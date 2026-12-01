/**
 * 《希尔达：黄昏的回声·归途 V5.0》全角色环境微互动与对话视线联动引擎
 * - 实时评估天气、热源、未解线索/机关、剧情标记、雷暴/巨钟噪音与待机时间
 * - 驱动角色微表情、微动作、头顶手绘涂鸦气泡（绝不打断沉浸感）
 * - 驱动枝枝（Twig）伴随 AI：弹性跟随希尔达、嗅探线索刨爪提示、壁炉打盹、雷声贴靠
 * - 驱动对话双向转身、眼神互锁、听者微微点头演出
 */

import { CAST_PROFILES } from '../../content/cast';
import type {
  CharacterId,
  DialogueLine,
  EnvironmentReactionRule,
  ExpressionId,
  Facing,
  HotspotDef,
  MicroActionId,
  SceneDef,
  ThoughtBubbleIcon,
  Vec2,
} from '../../state/types';
import { NavMesh, distance } from '../nav/NavMesh';

export type AmbientNoiseKind = 'thunder' | 'bell' | 'steam' | 'water' | 'mechanism';

export interface LiveActorRuntime {
  id: CharacterId;
  x: number;
  y: number;
  facing: Facing;
  scale: number;
  expression: ExpressionId;
  microAction: MicroActionId;
  actionExpiresAt: number;
  actionPriority: number;
  bubbleIcon: ThoughtBubbleIcon | null;
  bubbleExpiresAt: number;
  lookAt: Vec2 | null;
  isWalking: boolean;
  isTalking: boolean;
  isListeningNod: boolean;
  idleSeconds: number;
  followPlayer: boolean;
  baseExpression: ExpressionId;
  baseMicroAction: MicroActionId;
  /** 同伴/枝枝寻路目标 */
  wanderTarget: Vec2 | null;
  wanderCooldown: number;
}

export interface MicroLifeFrameInput {
  dt: number;
  scene: SceneDef;
  navMesh: NavMesh;
  flags: Record<string, boolean>;
  mouseWorld: Vec2 | null;
  activeDialogue: DialogueLine | null;
  solvedPuzzles: Record<string, boolean>;
}

export interface MicroLifeHooks {
  onActorExpressionChange?: (
    id: CharacterId,
    expression: ExpressionId,
    microAction: MicroActionId,
    bubbleIcon?: ThoughtBubbleIcon,
  ) => void;
}

export class CharacterMicroLife {
  private actors = new Map<CharacterId, LiveActorRuntime>();
  private cooldowns = new Map<string, number>();
  private elapsed = 0;
  private lastNoise: { kind: AmbientNoiseKind; at: number } | null = null;
  private hooks: MicroLifeHooks;

  constructor(hooks: MicroLifeHooks = {}) {
    this.hooks = hooks;
  }

  public clear(): void {
    this.actors.clear();
    this.cooldowns.clear();
    this.lastNoise = null;
  }

  public initScene(
    scene: SceneDef,
    navMesh: NavMesh,
    flags: Record<string, boolean>,
    hildaSpawn: Vec2,
    hildaFacing: Facing,
  ): void {
    this.actors.clear();
    this.lastNoise = null;

    const clampedHilda = navMesh.project(hildaSpawn);
    this.actors.set('hilda', {
      id: 'hilda',
      x: clampedHilda.x,
      y: clampedHilda.y,
      facing: hildaFacing,
      scale: navMesh.getScaleAtY(clampedHilda.y),
      expression: 'neutral',
      microAction: 'idle_breathe',
      actionExpiresAt: 0,
      actionPriority: 0,
      bubbleIcon: null,
      bubbleExpiresAt: 0,
      lookAt: null,
      isWalking: false,
      isTalking: false,
      isListeningNod: false,
      idleSeconds: 0,
      followPlayer: false,
      baseExpression: 'neutral',
      baseMicroAction: 'idle_breathe',
      wanderTarget: null,
      wanderCooldown: 0,
    });

    for (const placement of scene.characters) {
      if (placement.characterId === 'hilda') continue;
      if (placement.visibleWhenFlag && !flags[placement.visibleWhenFlag]) continue;
      if (placement.hiddenWhenFlag && flags[placement.hiddenWhenFlag]) continue;

      const profile = CAST_PROFILES[placement.characterId];
      const pos = placement.followPlayer
        ? navMesh.project({ x: clampedHilda.x - 62, y: clampedHilda.y + 8 })
        : { x: placement.x, y: placement.y };
      const scale =
        placement.characterId === 'alfur'
          ? navMesh.getScaleAtY(pos.y) * 0.85
          : placement.characterId === 'woff'
            ? 0.96
            : navMesh.getScaleAtY(pos.y);

      const baseExpr = placement.defaultExpression ?? profile.defaultExpression;
      const baseAction = placement.defaultMicroAction ?? 'idle_breathe';

      this.actors.set(placement.characterId, {
        id: placement.characterId,
        x: pos.x,
        y: pos.y,
        facing: placement.facing,
        scale,
        expression: baseExpr,
        microAction: baseAction,
        actionExpiresAt: 0,
        actionPriority: 0,
        bubbleIcon: null,
        bubbleExpiresAt: 0,
        lookAt: null,
        isWalking: false,
        isTalking: false,
        isListeningNod: false,
        idleSeconds: Math.random() * 2.5,
        followPlayer: Boolean(placement.followPlayer),
        baseExpression: baseExpr,
        baseMicroAction: baseAction,
        wanderTarget: null,
        wanderCooldown: 2 + Math.random() * 2,
      });
    }
  }

  /** 动态刷新由 flag 控制的可见角色（例如营救/剧情后同伴现身或离开） */
  public syncConditionalActors(scene: SceneDef, navMesh: NavMesh, flags: Record<string, boolean>): void {
    const hilda = this.actors.get('hilda');
    for (const placement of scene.characters) {
      if (placement.characterId === 'hilda') continue;
      const shouldShow =
        (!placement.visibleWhenFlag || Boolean(flags[placement.visibleWhenFlag])) &&
        (!placement.hiddenWhenFlag || !flags[placement.hiddenWhenFlag]);

      const existing = this.actors.get(placement.characterId);
      if (shouldShow && !existing) {
        const profile = CAST_PROFILES[placement.characterId];
        const pos =
          placement.followPlayer && hilda
            ? navMesh.project({ x: hilda.x - 58, y: hilda.y + 6 })
            : { x: placement.x, y: placement.y };
        this.actors.set(placement.characterId, {
          id: placement.characterId,
          x: pos.x,
          y: pos.y,
          facing: placement.facing,
          scale: navMesh.getScaleAtY(pos.y),
          expression: placement.defaultExpression ?? profile.defaultExpression,
          microAction: placement.defaultMicroAction ?? 'idle_breathe',
          actionExpiresAt: 0,
          actionPriority: 0,
          bubbleIcon: null,
          bubbleExpiresAt: 0,
          lookAt: null,
          isWalking: false,
          isTalking: false,
          isListeningNod: false,
          idleSeconds: 0,
          followPlayer: Boolean(placement.followPlayer),
          baseExpression: placement.defaultExpression ?? profile.defaultExpression,
          baseMicroAction: placement.defaultMicroAction ?? 'idle_breathe',
          wanderTarget: null,
          wanderCooldown: 2,
        });
      } else if (!shouldShow && existing) {
        this.actors.delete(placement.characterId);
      }
    }
  }

  public getActor(id: CharacterId): LiveActorRuntime | undefined {
    return this.actors.get(id);
  }

  public getAllActors(): LiveActorRuntime[] {
    return Array.from(this.actors.values());
  }

  /** 外部（StageEngine 寻路）更新希尔达位置与行走态 */
  public setPlayerTransform(pos: Vec2, facing: Facing, isWalking: boolean, scale: number): void {
    const hilda = this.actors.get('hilda');
    if (!hilda) return;
    hilda.x = pos.x;
    hilda.y = pos.y;
    hilda.facing = facing;
    hilda.scale = scale;
    hilda.isWalking = isWalking;
    if (isWalking) {
      hilda.idleSeconds = 0;
    }
  }

  /** 触发雷声/巨钟/蒸汽等环境声响，立刻联动全员反应 */
  public emitNoise(kind: AmbientNoiseKind): void {
    this.lastNoise = { kind, at: this.elapsed };
  }

  /** 外部脚本或交互显式触发某个角色的微动作与表情 */
  public triggerReaction(
    id: CharacterId,
    expression: ExpressionId,
    microAction: MicroActionId,
    durationSec = 3.0,
    bubbleIcon?: ThoughtBubbleIcon,
    priority = 90,
  ): void {
    const actor = this.actors.get(id);
    if (!actor) return;
    actor.expression = expression;
    actor.microAction = microAction;
    actor.actionExpiresAt = this.elapsed + durationSec;
    actor.actionPriority = priority;
    if (bubbleIcon) {
      actor.bubbleIcon = bubbleIcon;
      actor.bubbleExpiresAt = this.elapsed + Math.min(durationSec, 3.2);
    }
    this.hooks.onActorExpressionChange?.(id, expression, microAction, bubbleIcon);
  }

  public update(input: MicroLifeFrameInput): void {
    const dt = Math.min(0.05, Math.max(0.001, input.dt));
    this.elapsed += dt;

    const hilda = this.actors.get('hilda');

    // 1. 更新枝枝 & 其他 followPlayer 同伴的智能伴随运动
    if (hilda) {
      for (const actor of this.actors.values()) {
        if (actor.id === 'hilda') continue;
        if (actor.followPlayer) {
          this.updateCompanionFollow(actor, hilda, input, dt);
        }
      }
    }

    // 2. 处理对话双向转身、眼神锁定与听者点头联动
    const dlg = input.activeDialogue;
    const speakerId: CharacterId | null =
      dlg && dlg.speaker !== 'narrator' ? dlg.speaker : null;
    const speakerActor = speakerId ? this.actors.get(speakerId) ?? null : null;

    // 确定主要听众（说话者是 NPC 时听众是希尔达；说话者是希尔达时听众是目标角色或最近 NPC）
    let listenerId: CharacterId | null = null;
    if (speakerId) {
      if (speakerId !== 'hilda') {
        listenerId = 'hilda';
      } else if (typeof dlg?.targetLookAt === 'string') {
        listenerId = dlg.targetLookAt;
      } else {
        let nearest: { id: CharacterId; dist: number } | null = null;
        for (const other of this.actors.values()) {
          if (other.id === 'hilda') continue;
          const d = hilda ? distance(hilda, other) : Infinity;
          if (!nearest || d < nearest.dist) {
            nearest = { id: other.id, dist: d };
          }
        }
        if (nearest && nearest.dist < 560) {
          listenerId = nearest.id;
        }
      }
    }

    // 3. 逐角色更新表情恢复、环境规则与视线追踪
    for (const actor of this.actors.values()) {
      actor.isTalking = speakerId === actor.id;
      actor.isListeningNod = listenerId === actor.id && !actor.isWalking;

      if (!actor.isWalking && !actor.isTalking) {
        actor.idleSeconds += dt;
      } else {
        actor.idleSeconds = 0;
      }

      // 气泡自然过期
      if (actor.bubbleIcon && this.elapsed >= actor.bubbleExpiresAt) {
        actor.bubbleIcon = null;
      }

      // 动作自然恢复
      if (actor.actionExpiresAt > 0 && this.elapsed >= actor.actionExpiresAt && !actor.isTalking) {
        actor.expression = actor.baseExpression;
        actor.microAction = actor.baseMicroAction;
        actor.actionExpiresAt = 0;
        actor.actionPriority = 0;
      }

      // 对话演出优先接管转身、表情与眼神
      if (speakerId && dlg) {
        if (actor.id === speakerId) {
          if (dlg.expression) actor.expression = dlg.expression;
          if (dlg.microAction) actor.microAction = dlg.microAction;

          const targetPos = this.resolveDialogueLookTarget(dlg, listenerId);
          if (targetPos) {
            actor.lookAt = targetPos;
            if (!actor.isWalking && Math.abs(targetPos.x - actor.x) > 12) {
              actor.facing = targetPos.x >= actor.x ? 'right' : 'left';
            }
          }
          continue;
        }
        if (actor.id === listenerId && speakerActor) {
          actor.lookAt = { x: speakerActor.x, y: speakerActor.y - 72 };
          if (!actor.isWalking && Math.abs(speakerActor.x - actor.x) > 12) {
            actor.facing = speakerActor.x >= actor.x ? 'right' : 'left';
          }
          if (actor.actionPriority < 50) {
            actor.expression = actor.id === 'twig' ? 'curious' : 'warm';
          }
          continue;
        }
      }

      // 常规非对话态：希尔达瞳孔柔和追踪鼠标光标；同伴追踪希尔达或最近热点
      if (actor.id === 'hilda') {
        actor.lookAt = input.mouseWorld;
      } else if (hilda) {
        actor.lookAt = { x: hilda.x, y: hilda.y - 76 };
      }

      // 评估环境微互动规则（行走中不抢占）
      if (!actor.isWalking) {
        this.evaluateRulesForActor(actor, input);
      }
    }
  }

  private resolveDialogueLookTarget(
    dlg: DialogueLine,
    fallbackListener: CharacterId | null,
  ): Vec2 | null {
    if (dlg.targetLookAt) {
      if (typeof dlg.targetLookAt === 'string') {
        const target = this.actors.get(dlg.targetLookAt);
        if (target) return { x: target.x, y: target.y - 74 };
      } else {
        return dlg.targetLookAt;
      }
    }
    if (fallbackListener) {
      const l = this.actors.get(fallbackListener);
      if (l) return { x: l.x, y: l.y - 74 };
    }
    return null;
  }

  private evaluateRulesForActor(actor: LiveActorRuntime, input: MicroLifeFrameInput): void {
    const profile = CAST_PROFILES[actor.id];
    if (!profile || profile.reactionRules.length === 0) return;

    let bestRule: EnvironmentReactionRule | null = null;
    let bestTargetPos: Vec2 | null = null;

    for (const rule of profile.reactionRules) {
      if (rule.priority <= actor.actionPriority && this.elapsed < actor.actionExpiresAt) {
        continue;
      }
      const cdKey = `${actor.id}:${rule.id}`;
      const readyAt = this.cooldowns.get(cdKey) ?? 0;
      if (this.elapsed < readyAt) continue;

      const match = this.matchTrigger(rule, actor, input);
      if (match.matched && (!bestRule || rule.priority > bestRule.priority)) {
        bestRule = rule;
        bestTargetPos = match.targetPos ?? null;
      }
    }

    if (!bestRule) return;

    const cdKey = `${actor.id}:${bestRule.id}`;
    this.cooldowns.set(cdKey, this.elapsed + bestRule.cooldownSec);

    actor.expression = bestRule.expression;
    actor.microAction = bestRule.microAction;
    actor.actionExpiresAt = this.elapsed + bestRule.durationSec;
    actor.actionPriority = bestRule.priority;

    if (bestRule.bubbleIcon) {
      actor.bubbleIcon = bestRule.bubbleIcon;
      actor.bubbleExpiresAt = this.elapsed + Math.min(bestRule.durationSec, 3.3);
    }

    if (bestTargetPos) {
      actor.lookAt = bestTargetPos;
      if (Math.abs(bestTargetPos.x - actor.x) > 14) {
        actor.facing = bestTargetPos.x >= actor.x ? 'right' : 'left';
      }
    }

    this.hooks.onActorExpressionChange?.(
      actor.id,
      actor.expression,
      actor.microAction,
      bestRule.bubbleIcon,
    );
  }

  private matchTrigger(
    rule: EnvironmentReactionRule,
    actor: LiveActorRuntime,
    input: MicroLifeFrameInput,
  ): { matched: boolean; targetPos?: Vec2 } {
    const tr = rule.trigger;
    switch (tr.kind) {
      case 'noise': {
        if (!this.lastNoise) return { matched: false };
        const fresh = this.elapsed - this.lastNoise.at < 1.2;
        if (!fresh || !tr.noiseKinds.includes(this.lastNoise.kind)) return { matched: false };
        const hilda = this.actors.get('hilda');
        return {
          matched: true,
          targetPos: rule.facingTarget === 'player' && hilda ? { x: hilda.x, y: hilda.y - 60 } : undefined,
        };
      }
      case 'weather': {
        if (!tr.weatherTypes.includes(input.scene.weather.kind)) return { matched: false };
        return { matched: actor.idleSeconds > 1.2 };
      }
      case 'near_light': {
        for (const light of input.scene.lights) {
          if (!tr.lightKinds.includes(light.kind)) continue;
          if (light.activeWhenFlag && !input.flags[light.activeWhenFlag]) continue;
          if (light.inactiveWhenFlag && input.flags[light.inactiveWhenFlag]) continue;
          const d = distance(actor, light);
          if (d <= tr.radius) {
            return { matched: true, targetPos: { x: light.x, y: light.y } };
          }
        }
        return { matched: false };
      }
      case 'near_hotspot': {
        const hs = this.findNearestInterestingHotspot(
          actor,
          input.scene.hotspots,
          input.flags,
          input.solvedPuzzles,
          tr.radius,
          tr.hotspotKinds,
          Boolean(tr.unsolvedOnly),
        );
        if (!hs) return { matched: false };
        return {
          matched: true,
          targetPos: {
            x: hs.bounds.x + hs.bounds.width * 0.5,
            y: hs.bounds.y + hs.bounds.height * 0.5,
          },
        };
      }
      case 'flag': {
        const val = Boolean(input.flags[tr.flag]);
        const expected = tr.expected ?? true;
        if (val !== expected) return { matched: false };
        const hilda = this.actors.get('hilda');
        return {
          matched: true,
          targetPos: rule.facingTarget === 'player' && hilda ? { x: hilda.x, y: hilda.y - 60 } : undefined,
        };
      }
      case 'idle': {
        if (actor.idleSeconds < tr.minSeconds) return { matched: false };
        const hilda = this.actors.get('hilda');
        return {
          matched: true,
          targetPos: rule.facingTarget === 'player' && hilda ? { x: hilda.x, y: hilda.y - 60 } : undefined,
        };
      }
      case 'dialogue_listen':
        return { matched: false };
    }
  }

  private findNearestInterestingHotspot(
    actor: Vec2,
    hotspots: HotspotDef[],
    flags: Record<string, boolean>,
    solvedPuzzles: Record<string, boolean>,
    radius: number,
    kinds?: HotspotDef['kind'][],
    unsolvedOnly = true,
  ): HotspotDef | null {
    let best: HotspotDef | null = null;
    let bestDist = radius;

    for (const hs of hotspots) {
      if (hs.visibleWhenFlag && !flags[hs.visibleWhenFlag]) continue;
      if (hs.hiddenWhenFlag && flags[hs.hiddenWhenFlag]) continue;
      if (kinds && !kinds.includes(hs.kind)) continue;
      if (unsolvedOnly && hs.puzzleId && solvedPuzzles[hs.puzzleId]) continue;

      const cx = hs.bounds.x + hs.bounds.width * 0.5;
      const cy = hs.bounds.y + hs.bounds.height * 0.5;
      const d = Math.hypot(actor.x - cx, actor.y - cy);
      if (d < bestDist) {
        bestDist = d;
        best = hs;
      }
    }
    return best;
  }

  /* ------------------------------------------------------------------------ */
  /* 枝枝（Twig）与随行伙伴智能跟随与嗅探行为                                   */
  /* ------------------------------------------------------------------------ */

  private updateCompanionFollow(
    actor: LiveActorRuntime,
    hilda: LiveActorRuntime,
    input: MicroLifeFrameInput,
    dt: number,
  ): void {
    const isThunderScared =
      this.lastNoise?.kind === 'thunder' && this.elapsed - this.lastNoise.at < 3.6;

    // 1. 雷声时立刻贴紧希尔达脚边！
    let desired: Vec2 | null = null;
    if (isThunderScared && actor.id === 'twig') {
      desired = input.navMesh.project({
        x: hilda.x + (hilda.facing === 'right' ? -30 : 30),
        y: hilda.y + 4,
      });
    } else {
      const distToHilda = distance(actor, hilda);
      if (distToHilda > 120) {
        // 紧随希尔达侧后方
        const sideOffset = hilda.facing === 'right' ? -68 : 68;
        desired = input.navMesh.project({ x: hilda.x + sideOffset, y: hilda.y + 8 });
        actor.wanderTarget = null;
      } else if (!hilda.isWalking && actor.id === 'twig') {
        // 希尔达停步时：优先寻找附近壁炉或未解线索跑过去嗅探提示！
        actor.wanderCooldown -= dt;
        if (actor.wanderCooldown <= 0 && !actor.wanderTarget) {
          actor.wanderCooldown = 4.2 + Math.random() * 4.0;
          const fireplace = input.scene.lights.find((l) => l.kind === 'fireplace');
          const nearHotspot = this.findNearestInterestingHotspot(
            hilda,
            input.scene.hotspots,
            input.flags,
            input.solvedPuzzles,
            290,
            ['pickup', 'puzzle', 'sketch'],
            true,
          );
          if (nearHotspot) {
            actor.wanderTarget = input.navMesh.project({
              x: nearHotspot.walkTo.x + (Math.random() > 0.5 ? 24 : -24),
              y: nearHotspot.walkTo.y + 6,
            });
          } else if (fireplace && distance(hilda, fireplace) < 360) {
            actor.wanderTarget = input.navMesh.project({
              x: fireplace.x + 28,
              y: Math.max(hilda.y - 10, input.navMesh.polygon.yMin + 24),
            });
          } else {
            actor.wanderTarget = input.navMesh.project({
              x: hilda.x + (Math.random() - 0.5) * 140,
              y: hilda.y + (Math.random() - 0.5) * 32,
            });
          }
        }
        desired = actor.wanderTarget;
      }
    }

    if (!desired) {
      actor.isWalking = false;
      return;
    }

    const dx = desired.x - actor.x;
    const dy = desired.y - actor.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 10) {
      actor.isWalking = false;
      actor.wanderTarget = null;
      return;
    }

    const speed = isThunderScared ? 240 : dist > 160 ? 225 : 135;
    const step = Math.min(dist, speed * dt);
    actor.x += (dx / dist) * step;
    actor.y += (dy / dist) * step;
    actor.scale = input.navMesh.getScaleAtY(actor.y);
    actor.isWalking = true;
    actor.idleSeconds = 0;
    if (Math.abs(dx) > 2) {
      actor.facing = dx >= 0 ? 'right' : 'left';
    }
  }
}
