/** F1 키 위에 생산 계획 막대로 그린 제품 표시. 옆에 제품명이 있으므로 장식으로 처리한다. */
export function PlanKeyMark({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 512 512" width={size} height={size} style={{ display: 'block', flex: 'none' }}>
      <rect width="512" height="512" rx="96" fill="#0f172a" />
      <g transform="translate(256 256) scale(1.18) translate(-256 -256)">
        <rect x="96" y="92" width="320" height="336" rx="58" fill="#5b6f9a" />
        <rect x="106" y="92" width="300" height="290" rx="50" fill="#ffffff" />
        <g transform="translate(256 237) scale(.72) translate(-256 -256)" fill="#0f172a">
          <rect x="112" y="122" width="64" height="268" rx="10" />
          <rect x="190" y="122" width="116" height="64" rx="10" />
          <rect x="190" y="218" width="68" height="64" rx="10" />
          <rect x="268" y="218" width="38" height="64" rx="10" fill="#a9c1f5" />
          <path d="M400 390H336V198L322 206V152L366 122H400Z" fill="#db0060" />
        </g>
      </g>
    </svg>
  );
}
