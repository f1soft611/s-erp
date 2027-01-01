export type CommonViewMode = 'kanban' | 'feed' | 'list' | 'file' | 'grid' | 'gantt';

export type CommonFileViewItem = {
  id: string | number;
  name: string;
  ownerLabel: string;
  dateLabel: string;
  sizeLabel: string;
  description?: string;
};
export type CommonViewCategoryColor = 'primary' | 'info' | 'success' | 'warning' | 'secondary';

export type CommonViewItem = {
  id: string | number;
  title: string;
  authorLabel: string;
  dateLabel: string;
  isPinned?: boolean;
  categoryLabel?: string;
  categoryColor?: CommonViewCategoryColor;
  categoryVariant?: 'filled' | 'outlined';
  statusLabel?: string;
  statusColor?: 'default' | 'error' | 'info' | 'success' | 'warning';
  statusVariant?: 'filled' | 'outlined';
  /** 상태 칩에 쓸 사용자 지정 색. 있으면 statusColor 대신 윤곽선·글자·옅은 배경에 쓴다. */
  statusColorHex?: string;
  metaLabel?: string;
  summary?: string;
};

export type CommonViewItemRenderer<T> = (
  item: T,
  index: number,
) => React.ReactNode;
