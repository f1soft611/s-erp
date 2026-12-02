import type { PanelLoadError } from '../../hooks/useInitialLoadState';
import { PANEL_LOAD_ERROR_MESSAGES } from '../loadErrorMessages';
import { CenteredErrorState } from '../CenteredErrorState';

type PanelLoadStateProps = {
  error: PanelLoadError;
  label: string;
  onRetry?: () => void;
};

/** 상세 패널 안에서 문서를 표시할 수 없을 때 보여 주는 공통 중앙 정렬 상태. 다시 시도는 network·server에만 노출한다. */
export function PanelLoadState({ error, label, onRetry }: PanelLoadStateProps) {
  const retryable = (error === 'network' || error === 'server') && Boolean(onRetry);
  return (
    <CenteredErrorState message={PANEL_LOAD_ERROR_MESSAGES[error]}
      onRetry={retryable ? onRetry : undefined} retryLabel={`${label} 다시 불러오기`} />
  );
}
