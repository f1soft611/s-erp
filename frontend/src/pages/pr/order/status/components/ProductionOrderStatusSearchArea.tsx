import ClearIcon from '@mui/icons-material/Clear';
import { IconButton, TextField } from '@mui/material';
import { PageSearchArea } from '../../../../../shared/components/PageSearchArea';
import type { PageSearchField, PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';

type SearchValues = Record<string, PageSearchFieldValue>;

type Props = {
  keyword: string;
  onKeywordChange: (value: string) => void;
  detailFields: PageSearchField[];
  detailValues: SearchValues;
  appliedDetailValues: SearchValues;
  defaultValues: SearchValues;
  onDetailValuesChange: (values: SearchValues) => void;
  onSearch: (values?: SearchValues) => void;
  onReset: () => void;
  initialized: boolean;
  loading: boolean;
};

export function ProductionOrderStatusSearchArea({
  keyword,
  onKeywordChange,
  detailFields,
  detailValues,
  appliedDetailValues,
  defaultValues,
  onDetailValuesChange,
  onSearch,
  onReset,
  initialized,
  loading,
}: Props) {
  return (
    <PageSearchArea
      searchField={(
        <TextField
          size="small"
          margin="none"
          placeholder="품번/품목명/규격/품군 검색"
          value={keyword}
          disabled={!initialized}
          onChange={(event) => onKeywordChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && initialized) {
              onSearch(appliedDetailValues);
            }
          }}
          slotProps={{
            htmlInput: { 'aria-label': '생산지시현황 빠른 검색' },
            input: {
              endAdornment: keyword ? (
                <IconButton
                  type="button"
                  size="small"
                  edge="end"
                  aria-label="생산지시현황 검색어 초기화"
                  onClick={() => onKeywordChange('')}
                  sx={{ p: 0.25 }}
                >
                  <ClearIcon fontSize="small" />
                </IconButton>
              ) : null,
            },
          }}
          sx={(theme) => ({
            width: '100%',
            height: 40,
            '& .MuiOutlinedInput-root': {
              height: '100%',
              borderRadius: '0 4px 4px 0',
              backgroundColor: theme.palette.background.paper,
            },
          })}
        />
      )}
      onDefaultSearch={() => {
        if (initialized) onSearch(appliedDetailValues);
      }}
      detailFields={detailFields}
      detailValues={detailValues}
      appliedDetailValues={appliedDetailValues}
      defaultValues={defaultValues}
      onDetailValuesChange={onDetailValuesChange}
      onDetailSearch={onSearch}
      onDetailReset={(values) => {
        onDetailValuesChange(values);
        onReset();
      }}
      detailLoading={loading || !initialized}
    />
  );
}
