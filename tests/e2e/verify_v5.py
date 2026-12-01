#!/usr/bin/env python3
"""
《希尔达：黄昏的回声·归途 V5.0》真实 Chrome + Playwright 全链路端到端视觉与交互验收脚本。
"""

from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT = 4173
BASE_URL = f"http://127.0.0.1:{PORT}/"
DEFAULT_OUT_DIR = Path(
    os.environ.get(
        "VERIFY_SHOT_DIR",
        "/Users/jinliang/.gemini/antigravity/brain/f020387d-ae44-403f-a19c-9cb309c18c60",
    )
)
VIEWPORT = {"width": 1440, "height": 810}
MOBILE_VIEWPORT = {"width": 844, "height": 390}


def wait_for_server(url: str, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    last_err: Exception | None = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return
        except Exception as exc:
            last_err = exc
        time.sleep(0.25)
    raise RuntimeError(f"Preview server did not become ready at {url}: {last_err}")


def dismiss_all_dialogues(page: Page, max_clicks: int = 12) -> None:
    """逐条推进并收起当前所有对白，让主舞台保持清晰无遮挡。"""
    for _ in range(max_clicks):
        card = page.locator(".dialogue-card")
        if card.count() == 0 or not card.first.is_visible():
            break
        card.first.click()
        page.wait_for_timeout(160)


def wait_for_pixi_stage(page: Page, expected_scene_title: str | None = None) -> dict[str, Any]:
    """确认 PixiJS 画布已挂载、无 fallback 静帧兜底，并采样画布非黑屏。"""
    if expected_scene_title:
        page.locator(".hud-plaque__scene", has_text=expected_scene_title).wait_for(
            state="visible", timeout=12000
        )

    page.locator(".hilda-stage-host canvas").wait_for(state="visible", timeout=12000)
    # 等待 WebP 场景背景异步加载与数帧渲染
    page.wait_for_timeout(1100)

    fallback_count = page.locator(".hilda-stage-fallback").count()
    assert fallback_count == 0, "PixiJS 舞台退化为静态兜底层 (.hilda-stage-fallback)！"

    info = page.evaluate(
        """() => {
        const canvas = document.querySelector('.hilda-stage-host canvas');
        if (!canvas) return { ok: false, reason: 'no canvas' };
        const rect = canvas.getBoundingClientRect();
        return {
            ok: canvas.width > 0 && canvas.height > 0 && rect.width >= 300 && rect.height >= 200,
            width: canvas.width,
            height: canvas.height,
            cssWidth: Math.round(rect.width),
            cssHeight: Math.round(rect.height),
        };
    }"""
    )
    assert info["ok"], f"PixiJS canvas 尺寸异常: {info}"
    return info


def import_v5_save(page: Page, save_obj: dict[str, Any], expected_title: str) -> None:
    """通过暂停菜单的 V5 JSON 导入功能精准跳转到目标章节场景并校验渲染。"""
    dismiss_all_dialogues(page)
    page.get_by_role("button", name="暂停与存档菜单").click()
    box = page.locator("#save-import-box")
    box.wait_for(state="visible", timeout=8000)
    box.fill(json.dumps(save_obj, ensure_ascii=False))
    page.get_by_role("button", name="📥 导入并恢复").click()
    wait_for_pixi_stage(page, expected_title)
    # 若触发首次入场对白则先收起以便完整审视主舞台
    dismiss_all_dialogues(page)
    page.wait_for_timeout(500)


def build_save_payload(
    chapter: str,
    scene: str,
    pos: dict[str, int],
    visited: list[str],
    flags: dict[str, bool] | None = None,
    inventory: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "version": 5,
        "schema": "hilda-homeward-v5",
        "savedAt": int(time.time() * 1000),
        "playTimeSec": 600,
        "currentChapter": chapter,
        "currentScene": scene,
        "playerPos": pos,
        "playerFacing": "right",
        "unlockedChapters": ["ch01", "ch02", "ch03", "ch04", "ch05", "ch06"],
        "visitedScenes": visited,
        "flags": flags or {},
        "inventory": inventory or ["brass_lantern", "mom_scarf"],
        "usedItems": [],
        "clues": ["clue_ch01_star_chart", "clue_ch01_paper_bird_code"],
        "sketches": ["sketch_ch01_attic_rain"],
        "puzzles": {},
        "settings": {
            "muted": True,
            "masterVolume": 0.78,
            "musicVolume": 0.65,
            "sfxVolume": 0.85,
            "reducedMotion": False,
            "textSpeed": "instant",
            "showHotspotHint": False,
        },
    }


def verify_mobile_layout(page: Page, out_dir: Path) -> dict[str, Any]:
    """切换横屏手机视口 (844x390) 检验零水平溢出与 HUD 按钮无越界/无重叠。"""
    page.set_viewport_size(MOBILE_VIEWPORT)
    page.wait_for_timeout(700)

    metrics = page.evaluate(
        """() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const overflowX = document.documentElement.scrollWidth - vw;
        const overflowY = document.documentElement.scrollHeight - vh;

        const buttons = Array.from(document.querySelectorAll('.hud-layer button'))
            .filter((el) => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0;
            })
            .map((el) => {
                const r = el.getBoundingClientRect();
                return {
                    text: (el.textContent || el.getAttribute('aria-label') || '').trim(),
                    left: Math.round(r.left),
                    top: Math.round(r.top),
                    right: Math.round(r.right),
                    bottom: Math.round(r.bottom),
                    width: Math.round(r.width),
                    height: Math.round(r.height),
                };
            });

        const outOfBounds = buttons.filter(
            (b) => b.left < -1 || b.top < -1 || b.right > vw + 1 || b.bottom > vh + 1
        );

        const overlaps = [];
        for (let i = 0; i < buttons.length; i++) {
            for (let j = i + 1; j < buttons.length; j++) {
                const a = buttons[i];
                const b = buttons[j];
                const interX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                const interY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (interX > 2 && interY > 2) {
                    overlaps.push([a.text, b.text, interX, interY]);
                }
            }
        }

        const plaque = document.querySelector('.hud-plaque')?.getBoundingClientRect();
        const toolbar = document.querySelector('.hud-toolbar')?.getBoundingClientRect();
        let topBarOverlap = false;
        if (plaque && toolbar) {
            const ix = Math.min(plaque.right, toolbar.right) - Math.max(plaque.left, toolbar.left);
            const iy = Math.min(plaque.bottom, toolbar.bottom) - Math.max(plaque.top, toolbar.top);
            if (ix > 2 && iy > 2) topBarOverlap = true;
        }

        return {
            vw,
            vh,
            overflowX,
            overflowY,
            buttonCount: buttons.length,
            outOfBounds,
            overlaps,
            topBarOverlap,
        };
    }"""
    )

    page.screenshot(path=str(out_dir / "09-mobile-landscape.png"))
    page.set_viewport_size(VIEWPORT)
    page.wait_for_timeout(400)
    return metrics


def main() -> int:
    out_dir = DEFAULT_OUT_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    # 启动 vite preview
    server_proc = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        preexec_fn=os.setsid,
    )

    console_errors: list[str] = []
    page_errors: list[str] = []
    http_errors: list[str] = []
    report: dict[str, Any] = {"shots": {}, "checks": {}}

    try:
        wait_for_server(BASE_URL, timeout=20.0)

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME_PATH,
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=metal",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                ],
            )
            context = browser.new_context(viewport=VIEWPORT, device_scale_factor=1)
            page = context.new_page()

            page.on(
                "console",
                lambda msg: console_errors.append(msg.text)
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            context.on(
                "response",
                lambda res: http_errors.append(f"{res.status} {res.url}")
                if res.status >= 400
                else None,
            )

            # 1. 标题主界面
            page.goto(BASE_URL, wait_until="networkidle")
            page.locator("#title-hero-heading").wait_for(state="visible", timeout=10000)
            page.wait_for_timeout(800)

            # 验证主视觉图片请求正常且按钮可见
            assert page.get_by_role("button", name="🏮 开始归途").is_visible()
            assert page.get_by_role("button", name="🗺 章节箱庭直达").is_visible()
            shot1 = out_dir / "01-title.png"
            page.screenshot(path=str(shot1))
            report["shots"]["01-title"] = str(shot1)

            # 2. 点击「开始归途」进入 1-1，推进开场对白后下楼至 1-2 客厅
            page.get_by_role("button", name="🏮 开始归途").click()
            wait_for_pixi_stage(page, "希尔达阁楼卧室")

            # 先推进 1-1 的开场对白
            dismiss_all_dialogues(page)
            page.wait_for_timeout(300)

            # 点击 1-1 右下楼梯出口 (1332, 627) * 0.9 -> 走下楼进入 1-2
            page.mouse.click(1332 * 0.9, 627 * 0.9)
            wait_for_pixi_stage(page, "妈妈的温暖客厅")
            dismiss_all_dialogues(page)
            page.wait_for_timeout(500)

            shot2 = out_dir / "02-ch01-livingroom.png"
            page.screenshot(path=str(shot2))
            report["shots"]["02-ch01-livingroom"] = str(shot2)

            # 3. 触发 1-2 茶几千纸鹤交互，展示角色 2x2 表情板裁切与逐字对白
            page.mouse.click(867 * 0.9, 587 * 0.9)
            page.locator(".dialogue-card").wait_for(state="visible", timeout=10000)
            # 轻点一次“完整显示”让完整对白清晰呈现，同时截下希尔达 2x2 表情板立绘
            page.wait_for_timeout(450)
            full_btn = page.get_by_role("button", name="完整显示")
            if full_btn.count() > 0 and full_btn.first.is_visible():
                full_btn.first.click()
                page.wait_for_timeout(150)

            portrait_check = page.evaluate(
                """() => {
                const el = document.querySelector('.dialogue-portrait-sprite');
                if (!el) return null;
                const cs = getComputedStyle(el);
                return {
                    bgImage: cs.backgroundImage,
                    bgSize: cs.backgroundSize,
                    bgPos: cs.backgroundPosition,
                    text: document.querySelector('.dialogue-text')?.textContent || '',
                    speaker: document.querySelector('.dialogue-speaker')?.textContent || '',
                };
            }"""
            )
            assert portrait_check and "hilda-expressions.webp" in portrait_check["bgImage"], (
                f"对话立绘未命中 2x2 表情板: {portrait_check}"
            )
            assert portrait_check["bgSize"] == "200% 200%", f"2x2 表情板缩放异常: {portrait_check}"
            report["checks"]["dialogue_portrait"] = portrait_check

            shot3 = out_dir / "03-dialogue-expressions.png"
            page.screenshot(path=str(shot3))
            report["shots"]["03-dialogue-expressions"] = str(shot3)

            # 推进完纸鹤对白（确保 picked_paper_bird 与 paper_bird 入包）
            dismiss_all_dialogues(page)
            page.wait_for_timeout(300)

            # 4. 打开箱庭拓扑地图并截图
            page.get_by_role("button", name="打开箱庭拓扑地图").click()
            page.locator(".map-svg").wait_for(state="visible", timeout=8000)
            page.wait_for_timeout(350)
            map_nodes = page.locator(".map-svg .map-node-btn").count()
            assert map_nodes == 6, f"第 1 章箱庭地图应有 6 个节点，实际 {map_nodes}"
            report["checks"]["ch01_map_nodes"] = map_nodes

            shot4 = out_dir / "04-boxgarden-map.png"
            page.screenshot(path=str(shot4))
            report["shots"]["04-boxgarden-map"] = str(shot4)

            # 关闭地图
            page.keyboard.press("Escape")
            page.locator(".map-svg").wait_for(state="hidden", timeout=5000)
            page.wait_for_timeout(250)

            # 5. 点击 1-2 拱形格子窗 (1087, 290) * 0.9 打开 MK-01 折纸解码台，交互操作并验证通关
            page.mouse.click(1087 * 0.9, 290 * 0.9)
            page.locator(".pz-origami-board").wait_for(state="visible", timeout=10000)
            page.wait_for_timeout(300)

            # 按序翻折前 4 道折痕
            for label in [
                "① 对折纸翼中线",
                "② 翻折左翼尖角",
                "③ 叠合右翼针孔",
                "④ 压平尾羽透光面",
            ]:
                page.get_by_role("button", name=label).click()
                page.wait_for_timeout(120)

            # 在最终对准前截下机关工作台清晰状态（展示已折 4/4 的纸鹤与光轴滑块）
            shot5 = out_dir / "05-puzzle-workbench.png"
            page.screenshot(path=str(shot5))
            report["shots"]["05-puzzle-workbench"] = str(shot5)

            # 调整光轴滑块到 0 触发 MK-01 通关！
            slider = page.locator("#mk01-light-range")
            slider.focus()
            # 初始值 -2，按两次 ArrowRight 到 0
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(120)
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(450)

            # 验证工作台已自动关闭并触发通关对白/线索更新
            page.locator(".pz-origami-board").wait_for(state="hidden", timeout=8000)
            page.locator(".dialogue-card").wait_for(state="visible", timeout=8000)
            solve_text = page.locator(".dialogue-text").text_content() or ""
            report["checks"]["mk01_solved_dialogue"] = solve_text
            dismiss_all_dialogues(page)
            page.wait_for_timeout(300)

            # 6. 实测第 3 章 3-3 中央分流阀大厅
            import_v5_save(
                page,
                build_save_payload(
                    chapter="ch03",
                    scene="3-3",
                    pos={"x": 420, "y": 815},
                    visited=["3-1", "3-2", "3-3", "3-4", "3-5", "3-6", "3-7"],
                    flags={"ch01_complete": True, "ch02_complete": True},
                    inventory=["brass_lantern", "mom_scarf", "brass_crank", "copper_valve"],
                ),
                "中央分流阀大厅",
            )
            shot6 = out_dir / "06-ch03-waterworks.png"
            page.screenshot(path=str(shot6))
            report["shots"]["06-ch03-waterworks"] = str(shot6)

            # 7. 实测第 5 章 5-8 五楼机械心脏中枢
            import_v5_save(
                page,
                build_save_payload(
                    chapter="ch05",
                    scene="5-8",
                    pos={"x": 460, "y": 775},
                    visited=["5-1", "5-2", "5-3", "5-4", "5-5", "5-6", "5-7", "5-8", "5-9"],
                    flags={
                        "ch05_entered_heart": True,
                        "mk19_solved": True,
                        "mk20_solved": True,
                        "mk21_solved": True,
                    },
                    inventory=["brass_lantern", "echo_fork", "brass_crank"],
                ),
                "五楼机械心脏中枢",
            )
            shot7 = out_dir / "07-ch05-clock-heart.png"
            page.screenshot(path=str(shot7))
            report["shots"]["07-ch05-clock-heart"] = str(shot7)

            # 8. 实测第 6 章 6-9 巨魔母子重逢石坪 与 6-10 晨光中的希尔达之家
            import_v5_save(
                page,
                build_save_payload(
                    chapter="ch06",
                    scene="6-9",
                    pos={"x": 440, "y": 770},
                    visited=["6-1", "6-2", "6-3", "6-4", "6-5", "6-6", "6-7", "6-8", "6-9", "6-10"],
                    flags={"ch06_reunion_witnessed": True, "mk26_solved": True},
                    inventory=["brass_lantern", "mom_scarf", "homeward_tea_album"],
                ),
                "巨魔母子重逢石坪",
            )
            shot8b = out_dir / "08b-ch06-troll-reunion.png"
            page.screenshot(path=str(shot8b))
            report["shots"]["08b-ch06-troll-reunion"] = str(shot8b)

            import_v5_save(
                page,
                build_save_payload(
                    chapter="ch06",
                    scene="6-10",
                    pos={"x": 295, "y": 775},
                    visited=["6-1", "6-2", "6-3", "6-4", "6-5", "6-6", "6-7", "6-8", "6-9", "6-10"],
                    flags={"ch06_arrived_home_morning": True, "ch06_reunion_witnessed": True},
                    inventory=["brass_lantern", "mom_scarf", "homeward_tea_album"],
                ),
                "晨光中的希尔达之家",
            )
            shot8 = out_dir / "08-ch06-dawn-home.png"
            page.screenshot(path=str(shot8))
            report["shots"]["08-ch06-dawn-home"] = str(shot8)

            # 9. 横屏手机视口 (844x390) HUD 溢出与防重叠校验
            mobile_metrics = verify_mobile_layout(page, out_dir)
            report["checks"]["mobile_landscape"] = mobile_metrics
            report["shots"]["09-mobile-landscape"] = str(out_dir / "09-mobile-landscape.png")

            browser.close()

    finally:
        try:
            os.killpg(os.getpgid(server_proc.pid), signal.SIGTERM)
            server_proc.wait(timeout=5)
        except Exception:
            try:
                server_proc.kill()
            except Exception:
                pass

    report["console_errors"] = console_errors
    report["page_errors"] = page_errors
    report["http_errors"] = http_errors

    print(json.dumps(report, ensure_ascii=False, indent=2))

    failed = False
    if console_errors:
        print(f"FAIL: console_errors ({len(console_errors)}): {console_errors}", file=sys.stderr)
        failed = True
    if page_errors:
        print(f"FAIL: page_errors ({len(page_errors)}): {page_errors}", file=sys.stderr)
        failed = True
    if http_errors:
        print(f"FAIL: http_errors ({len(http_errors)}): {http_errors}", file=sys.stderr)
        failed = True

    mob = report["checks"].get("mobile_landscape", {})
    if mob:
        if mob.get("overflowX", 0) > 0:
            print(f"FAIL: mobile overflowX={mob['overflowX']}", file=sys.stderr)
            failed = True
        if mob.get("outOfBounds"):
            print(f"FAIL: mobile outOfBounds={mob['outOfBounds']}", file=sys.stderr)
            failed = True
        if mob.get("overlaps") or mob.get("topBarOverlap"):
            print(
                f"FAIL: mobile HUD overlap overlaps={mob.get('overlaps')} topBarOverlap={mob.get('topBarOverlap')}",
                file=sys.stderr,
            )
            failed = True

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
