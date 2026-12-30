import { Button } from '@mui/material';

type CodePickerEditorProps = {
  /** 컬럼 헤더명. 버튼 문구를 `{헤더명} 선택`으로 만든다. */
  headerName?: string;
  onPick: () => void;
};

export function CodePickerEditor({ headerName, onPick }: CodePickerEditorProps) {
  return (
    <Button
      size="small"
      onClick={onPick}
      fullWidth
      sx={{
        height: '100%',
        minHeight: 0,
        py: 0,
        px: 1,
        flex: 1,
        width: '100%',
        minWidth: 0,
        justifyContent: 'flex-start',
      }}
    >
      {`${headerName?.trim() || '코드'} 선택`}
    </Button>
  );
}
