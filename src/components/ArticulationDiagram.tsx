import type { ArticulationPose, Phoneme } from '../types/phonetics';

interface ArticulationDiagramProps {
  primary: Phoneme;
  compare?: Phoneme | null;
  slowMode?: boolean;
  motionPaused?: boolean;
}

/**
 * 将抽象的 ArticulationPose 参数 (0~100) 映射为矢状面口腔剖面 SVG 坐标。
 * 视图朝左（传统语音学标准）：左侧为嘴唇/牙齿，中间为硬腭/舌体，右侧为软腭/咽腔/声带。
 */
function buildTonguePath(pose: ArticulationPose): string {
  // 口腔活动范围 X: 74(齿间) ~ 238(咽壁前), Y: 92(硬腭顶) ~ 196(口底)
  const jawOffset = (pose.jawOpen / 100) * 26;
  const tipX = pose.dentalContact
    ? 68
    : 84 + (pose.tongueTipX / 100) * 86;
  const tipY = pose.dentalContact
    ? 135
    : 108 + (pose.tongueTipY / 100) * 66 + jawOffset * 0.35;

  const bodyX = 112 + (pose.tongueBodyX / 100) * 92;
  const bodyY = 98 + (pose.tongueBodyY / 100) * 72 + jawOffset * 0.25;

  // 美音卷舌：舌尖轻微向后上翘形成凹面
  const retroC1X = pose.retroflex ? tipX + 12 : tipX + 18;
  const retroC1Y = pose.retroflex ? tipY - 18 : tipY - 6;

  // 舌根锚定在咽底 (224, 212) 与口底前侧 (108, 198 + jawOffset*0.5)
  const floorY = 188 + jawOffset * 0.45;
  return [
    `M 106 ${floorY.toFixed(1)}`,
    `C 94 ${(floorY - 18).toFixed(1)}, ${(tipX - 8).toFixed(1)} ${(tipY + 12).toFixed(1)}, ${tipX.toFixed(1)} ${tipY.toFixed(1)}`,
    `C ${retroC1X.toFixed(1)} ${retroC1Y.toFixed(1)}, ${(bodyX - 24).toFixed(1)} ${(bodyY - 4).toFixed(1)}, ${bodyX.toFixed(1)} ${bodyY.toFixed(1)}`,
    `C ${(bodyX + 32).toFixed(1)} ${(bodyY + 8).toFixed(1)}, 222 ${(bodyY + 34).toFixed(1)}, 226 218`,
    `L 168 228`,
    `C 138 224, 118 ${(floorY + 12).toFixed(1)}, 106 ${floorY.toFixed(1)}`,
    'Z',
  ].join(' ');
}

function buildLipCoords(pose: ArticulationPose) {
  const jawDrop = (pose.jawOpen / 100) * 24;
  const protrude = (pose.lipRound / 100) * 14;
  const upperLipX = 64 - protrude;
  const lowerLipX =
    pose.lipContact === 'labiodental'
      ? 72
      : 66 - protrude * 0.92;
  const lowerLipY =
    pose.lipContact === 'bilabial'
      ? 135
      : pose.lipContact === 'labiodental'
        ? 139
        : 148 + jawDrop;
  return { upperLipX, lowerLipX, lowerLipY, jawDrop };
}

function buildAirflowPath(pose: ArticulationPose): string {
  if (pose.velumOpen) {
    // 鼻音气流：从喉咙经软腭后方进入鼻腔向前流出
    return 'M 244 212 C 244 150, 236 100, 198 72 C 158 46, 108 58, 62 76';
  }
  const jawDrop = (pose.jawOpen / 100) * 18;
  const exitY = pose.dentalContact ? 133 : 138 + jawDrop * 0.35;
  const midY = Math.max(96, 106 + (pose.tongueBodyY / 100) * 24);
  return `M 244 214 C 242 152, 212 ${midY.toFixed(1)}, 148 ${(midY + 6).toFixed(1)} C 108 ${(midY + 14).toFixed(1)}, 82 ${exitY.toFixed(1)}, 34 ${exitY.toFixed(1)}`;
}

export function ArticulationDiagram({
  primary,
  compare,
  slowMode = false,
  motionPaused = false,
}: ArticulationDiagramProps) {
  const lipsA = buildLipCoords(primary.pose);
  const tongueA = buildTonguePath(primary.pose);
  const airflowA = buildAirflowPath(primary.pose);

  const lipsB = compare ? buildLipCoords(compare.pose) : null;
  const tongueB = compare ? buildTonguePath(compare.pose) : null;

  const airflowClass = motionPaused
    ? ''
    : slowMode
      ? 'animate-airflow-slow'
      : 'animate-airflow';
  const vocalClass = motionPaused
    ? ''
    : slowMode
      ? 'animate-vocal-slow'
      : 'animate-vocal';

  const titleText = compare
    ? `${primary.ipa} 与 ${compare.ipa} 的口腔矢状面叠图对比`
    : `${primary.ipa} (${primary.anchorWord}) 的口腔发声剖面示意图`;

  return (
    <figure className="theme-well relative rounded-2xl border border-slate-800/90 p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" />
            <span className="font-ipa text-sm">{primary.ipa}</span>
            <span lang="en-US" className="text-slate-400">
              {primary.anchorWord}
            </span>
          </span>
          {compare && (
            <span className="inline-flex items-center gap-1.5 font-medium text-sky-300">
              <span
                className="h-2.5 w-2.5 rounded-full border border-sky-300 bg-sky-400/35"
                aria-hidden="true"
              />
              <span className="font-ipa text-sm">{compare.ipa}</span>
              <span lang="en-US" className="text-slate-400">
                {compare.anchorWord}
              </span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <span
            className={
              primary.pose.voiced
                ? 'rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-rose-300'
                : 'rounded-full border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-300'
            }
          >
            {primary.pose.voiced ? '浊音 · 声带震动' : '清音 · 纯气流'}
          </span>
          {primary.pose.velumOpen && (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
              鼻腔共鸣
            </span>
          )}
          {primary.pose.retroflex && (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
              美式卷舌
            </span>
          )}
        </div>
      </div>

      <svg
        role="img"
        viewBox="0 0 360 250"
        className="h-auto w-full select-none"
      >
        <title>{titleText}</title>
        <defs>
          <linearGradient id="tongue-primary" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--svg-primary)' }} stopOpacity="0.62" />
            <stop offset="100%" style={{ stopColor: 'var(--svg-primary-end)' }} stopOpacity="0.28" />
          </linearGradient>
          <linearGradient id="tongue-compare" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--svg-compare)' }} stopOpacity="0.45" />
            <stop offset="100%" style={{ stopColor: 'var(--svg-compare-end)' }} stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* 背景声学参考栅格 */}
        <g stroke="var(--svg-grid)" strokeWidth="0.7" opacity="0.65">
          <line x1="20" y1="60" x2="340" y2="60" />
          <line x1="20" y1="120" x2="340" y2="120" />
          <line x1="20" y1="180" x2="340" y2="180" />
          <line x1="90" y1="20" x2="90" y2="235" />
          <line x1="180" y1="20" x2="180" y2="235" />
          <line x1="270" y1="20" x2="270" y2="235" />
        </g>

        {/* 头部外轮廓与鼻梁/额头 */}
        <path
          d="M 100 18 C 82 34, 72 58, 52 84 C 46 92, 52 100, 66 102 L 70 116"
          fill="none"
          stroke="var(--svg-outline)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* 鼻腔通道（鼻音时高亮） */}
        <path
          d="M 68 88 C 98 62, 160 44, 212 66 C 234 76, 250 94, 256 120"
          fill="none"
          stroke={primary.pose.velumOpen ? 'var(--svg-nasal)' : 'var(--svg-nasal-idle)'}
          strokeWidth={primary.pose.velumOpen ? '2.5' : '1.6'}
          strokeDasharray={primary.pose.velumOpen ? undefined : '4 4'}
        />

        {/* 口腔上壁：齿龈 -> 硬腭 -> 软腭(悬雍垂) -> 咽后壁 */}
        <path
          d={`M 82 114 C 92 104, 102 96, 118 92 C 148 84, 186 84, 212 96 C ${
            primary.pose.velumOpen ? '220 112, 224 124, 220 132' : '228 102, 240 108, 252 112'
          }`}
          fill="none"
          stroke="var(--svg-palate)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* 咽后壁与气管通道 */}
        <path
          d="M 262 112 L 266 236 M 228 214 L 228 236"
          fill="none"
          stroke="var(--svg-outline)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* 上唇 & 上门牙 */}
        <path
          d={`M 70 116 C ${lipsA.upperLipX - 6} 122, ${lipsA.upperLipX} 134, 76 132`}
          fill="var(--svg-lip-fill)"
          stroke="var(--svg-lip-stroke)"
          strokeWidth="2"
          className="transition-all duration-300"
        />
        <path
          d="M 76 117 L 74 134 L 83 133 L 84 117 Z"
          fill="var(--svg-tooth-fill)"
          fillOpacity="0.92"
          stroke="var(--svg-tooth-stroke)"
          strokeWidth="1"
        />

        {/* 下唇 & 下门牙 & 下颌外缘 */}
        <path
          d={`M ${lipsA.lowerLipX} ${lipsA.lowerLipY} C ${lipsA.lowerLipX - 10} ${lipsA.lowerLipY + 12}, 62 ${lipsA.lowerLipY + 34}, 88 ${lipsA.lowerLipY + 46} C 122 ${lipsA.lowerLipY + 56}, 168 232, 216 234`}
          fill="none"
          stroke="var(--svg-outline)"
          strokeWidth="2"
          strokeLinecap="round"
          className="transition-all duration-300"
        />
        <path
          d={`M 78 ${lipsA.lowerLipY + 2} L 78 ${lipsA.lowerLipY - 12} L 86 ${lipsA.lowerLipY - 11} L 86 ${lipsA.lowerLipY + 3} Z`}
          fill="var(--svg-tooth-fill)"
          fillOpacity="0.9"
          stroke="var(--svg-tooth-stroke)"
          strokeWidth="1"
          className="transition-all duration-300"
        />

        {/* 对比模式：次音素（蓝色虚线轮廓） */}
        {compare && tongueB && lipsB && (
          <g>
            <path
              d={tongueB}
              fill="url(#tongue-compare)"
              stroke="var(--svg-compare)"
              strokeWidth="2.2"
              strokeDasharray="6 4"
            />
            <circle
              cx={lipsB.lowerLipX}
              cy={lipsB.lowerLipY}
              r="3.5"
              fill="var(--svg-compare)"
              opacity="0.85"
            />
          </g>
        )}

        {/* 主音素动态舌体 */}
        <path
          d={tongueA}
          fill="url(#tongue-primary)"
          stroke="var(--svg-primary)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          className="transition-all duration-300"
        />

        {/* 气流通道动画 */}
        <path
          d={airflowA}
          fill="none"
          stroke={
            primary.pose.velumOpen
              ? 'var(--svg-nasal)'
              : primary.pose.voiced
                ? 'var(--svg-voiced)'
                : 'var(--svg-compare)'
          }
          strokeWidth={primary.pose.airflow === 'plosive' ? '2.6' : '2'}
          strokeDasharray={
            primary.pose.airflow === 'plosive' ? '3 8' : '6 6'
          }
          strokeLinecap="round"
          opacity="0.9"
          className={airflowClass}
        />

        {/* 爆破点/摩擦点高亮脉冲圈 */}
        {primary.pose.dentalContact && (
          <circle
            cx="72"
            cy="135"
            r="9"
            fill="none"
            stroke="var(--svg-primary)"
            strokeWidth="1.8"
            strokeDasharray="3 3"
          />
        )}
        {primary.pose.lipContact === 'labiodental' && (
          <circle
            cx="74"
            cy="137"
            r="9"
            fill="none"
            stroke="var(--svg-voiced)"
            strokeWidth="1.8"
            strokeDasharray="3 3"
          />
        )}

        {/* 喉部声带震动指示器 */}
        <g transform="translate(232, 214)">
          <rect
            x="0"
            y="0"
            width="30"
            height="18"
            rx="6"
            fill={primary.pose.voiced ? 'var(--svg-voiced-fill)' : 'var(--svg-unvoiced-fill)'}
            stroke={primary.pose.voiced ? 'var(--svg-voiced)' : 'var(--svg-unvoiced-stroke)'}
            strokeWidth="1.2"
          />
          {primary.pose.voiced ? (
            <path
              d="M 5 9 Q 9 3, 13 9 T 21 9 T 26 9"
              fill="none"
              stroke="var(--svg-voiced)"
              strokeWidth="2"
              strokeLinecap="round"
              className={vocalClass}
            />
          ) : (
            <line
              x1="6"
              y1="9"
              x2="24"
              y2="9"
              stroke="var(--svg-palate)"
              strokeWidth="1.6"
              strokeDasharray="3 3"
            />
          )}
        </g>

        {/* 精简部位标注 */}
        <g fill="var(--svg-label)" fontSize="9.5">
          <text x="140" y="45">鼻腔</text>
          <text x="98" y="84">齿龈</text>
          <text x="152" y="76">硬腭</text>
          <text x="218" y="86">软腭</text>
          <text x="274" y="226" fill={primary.pose.voiced ? 'var(--svg-voiced-label)' : 'var(--svg-label)'}>
            {primary.pose.voiced ? '声带震动' : '声带静止'}
          </text>
          <text x="18" y="138" fill="var(--svg-label)">唇齿</text>
        </g>
      </svg>

      {/* 双音叠图对比时的数值差速览 */}
      {compare && (
        <figcaption className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5 text-[11px]">
          <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5">
            <div className="text-slate-400">开口度</div>
            <div className="mt-0.5 font-medium text-slate-200">
              <span className="text-amber-300">{primary.pose.jawOpen}%</span>
              <span className="mx-1 text-slate-600">vs</span>
              <span className="text-sky-300">{compare.pose.jawOpen}%</span>
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5">
            <div className="text-slate-400">圆唇度</div>
            <div className="mt-0.5 font-medium text-slate-200">
              <span className="text-amber-300">{primary.pose.lipRound}%</span>
              <span className="mx-1 text-slate-600">vs</span>
              <span className="text-sky-300">{compare.pose.lipRound}%</span>
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/80 px-2.5 py-1.5">
            <div className="text-slate-400">舌体高度</div>
            <div className="mt-0.5 font-medium text-slate-200">
              <span className="text-amber-300">{100 - primary.pose.tongueBodyY}%</span>
              <span className="mx-1 text-slate-600">vs</span>
              <span className="text-sky-300">{100 - compare.pose.tongueBodyY}%</span>
            </div>
          </div>
        </figcaption>
      )}
    </figure>
  );
}
