import SearchIcon from '@mui/icons-material/Search';
import { Box, Button, InputAdornment, TextField } from '@mui/material';
import { FormDateField } from '../../../../../shared/components/FormDateField';

type Props = {
  productionDtFrom: string;
  productionDtTo: string;
  keyword: string;
  onChangeFrom: (value: string) => void;
  onChangeTo: (value: string) => void;
  onChangeKeyword: (value: string) => void;
  onSearch: () => void;
};

export function ProductionOrderStatusSearchArea({
  productionDtFrom, productionDtTo, keyword, onChangeFrom, onChangeTo, onChangeKeyword, onSearch,
}: Props) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-end' }}>
      <FormDateField label="생산일자(시작)" value={productionDtFrom} onChange={onChangeFrom} />
      <FormDateField label="생산일자(종료)" value={productionDtTo} onChange={onChangeTo} />
      <TextField
        size="small"
        label="통합검색"
        placeholder="품번·품목명·규격·품군"
        value={keyword}
        onChange={(event) => onChangeKeyword(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') onSearch(); }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        sx={{ width: 280 }}
      />
      <Button size="small" variant="contained" onClick={onSearch}>조회</Button>
    </Box>
  );
}
