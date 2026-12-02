import { useEffect, useState } from 'react';
import type { F1GridOption } from '../../../../../shared/components/f1-grid';
import type { PageSearchFieldOption } from '../../../../../shared/components/page-search/searchFields';
import { fetchClassifications } from '../../classification/services/classification.service';
import type { Classification } from '../../classification/types/classification.types';
import { DEFAULT_COUNTRY_CODE } from '../data/customerGridData';
import { fetchCountryOptions } from '../services/customerManagement.service';

const FALLBACK_COUNTRIES: F1GridOption[] = [{ value: DEFAULT_COUNTRY_CODE, label: '대한민국' }];

/** 거래처 화면의 선택 목록(국가, 상세검색의 분류1·분류2). 분류2 선택지는 부모(분류1) id를 parentValue로 가진다. 보조 정보라 조회에 실패해도 화면은 그대로 쓴다. */
export function useCustomerOptions() {
  const [classifications, setClassifications] = useState<Classification[]>([]);
  const [countryOptions, setCountryOptions] = useState<F1GridOption[]>(FALLBACK_COUNTRIES);

  useEffect(() => {
    let active = true;
    fetchClassifications('partner')
      .then((rows) => { if (active) setClassifications(rows); })
      .catch(() => undefined);
    fetchCountryOptions()
      .then((options) => { if (active && options.length) setCountryOptions(options); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const kind1Options: F1GridOption[] = classifications
    .filter((row) => row.level === 1)
    .sort((left, right) => left.sortSeq - right.sortSeq)
    .map((row) => ({ value: String(row.id), label: row.name }));
  const kind2Options: PageSearchFieldOption[] = classifications
    .filter((row) => row.level === 2)
    .sort((left, right) => left.sortSeq - right.sortSeq)
    .map((row) => ({
      value: String(row.id),
      label: row.name,
      ...(row.parentId == null ? {} : { parentValue: String(row.parentId) }),
    }));

  return { countryOptions, kind1Options, kind2Options };
}
