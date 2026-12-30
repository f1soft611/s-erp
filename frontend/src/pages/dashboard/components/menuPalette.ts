/** 좌측 모듈 바·메뉴 패널이 함께 쓰는 색. 선택 띠 색은 여기 한 곳에서 맞춘다. */
export function menuPalette(isDark: boolean) {
  return isDark
    ? {
        panelBg: '#111827',
        text: '#cbd5e1',
        strong: '#e2e8f0',
        hover: 'rgba(148,163,184,0.08)',
        selectedBg: 'rgba(96,165,250,0.18)',
        selectedText: '#dbeafe',
        bar: '#60a5fa',
        guide: 'rgba(148,163,184,0.2)',
      }
    : {
        panelBg: '#ffffff',
        text: '#334155',
        strong: '#1e293b',
        hover: '#f6f7f9',
        selectedBg: '#eff4ff',
        selectedText: '#1d4ed8',
        bar: '#2563eb',
        guide: '#dbe3ef',
      };
}

/** 메뉴 트리와 즐겨찾기 트리가 함께 쓰는 행 모양: 글자 크기·굵기, 선택 띠, 하위 세로선. */
export function menuTreeItemSx(isDark: boolean, { group, selected }: { group: boolean; selected?: boolean }) {
  const palette = menuPalette(isDark);
  const selectedSx = {
    color: palette.selectedText,
    bgcolor: palette.selectedBg,
    borderLeftColor: palette.bar,
    borderRadius: '4px 8px 8px 4px',
  };
  return {
    // MUI가 선택·포커스 상태에 자체 배경을 입히므로 같은 상태를 함께 덮어쓴다.
    '& > .MuiTreeItem-content, & > .MuiTreeItem-content[data-selected], & > .MuiTreeItem-content[data-selected][data-focused]': {
      minHeight: 38,
      mb: 0.25,
      borderRadius: '8px',
      borderLeft: '3px solid transparent',
      color: group ? palette.strong : palette.text,
      bgcolor: 'transparent',
      ...(selected ? selectedSx : {}),
    },
    '& > .MuiTreeItem-content:hover, & > .MuiTreeItem-content[data-focused]': {
      bgcolor: selected ? palette.selectedBg : palette.hover,
    },
    // selected를 넘기지 않으면 트리 자체의 선택 상태를 따른다(즐겨찾기).
    ...(selected === undefined && !group
      ? {
          '& > .MuiTreeItem-content[data-selected], & > .MuiTreeItem-content[data-selected][data-focused]': {
            minHeight: 38,
            mb: 0.25,
            borderLeft: `3px solid ${palette.bar}`,
            ...selectedSx,
            '& .MuiTreeItem-label': { fontWeight: 700 },
          },
        }
      : {}),
    '& > .MuiTreeItem-content .MuiTreeItem-label': {
      fontSize: '0.875rem',
      fontWeight: group || selected ? 700 : 400,
    },
    '& > .MuiTreeItem-groupTransition': {
      ml: 1.75,
      pl: 0.5,
      borderLeft: `1px solid ${palette.guide}`,
    },
  };
}
