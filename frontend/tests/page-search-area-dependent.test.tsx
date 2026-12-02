import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PageSearchArea } from '../src/shared/components/PageSearchArea';
import {
  getDependentOptions,
  type PageSearchField,
} from '../src/shared/components/page-search/searchFields';

const kind2Options = [
  { value: '11', label: '구매', parentValue: '6' },
  { value: '12', label: '수입', parentValue: '6' },
  { value: '14', label: '국내매출', parentValue: '7' },
  { value: '99', label: '상위 없음' },
];

const fields: PageSearchField[] = [
  {
    field: 'kind1', label: '분류1', type: 'select', searchSpan: 1,
    options: [{ value: '4', label: '본사' }, { value: '6', label: '매입처' }, { value: '7', label: '매출처' }],
  },
  { field: 'kind2', label: '분류2', type: 'select', searchSpan: 1, dependsOn: 'kind1', options: kind2Options },
];

function openDetail() {
  fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
}

function choose(label: string, optionName: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(screen.getByRole('option', { name: optionName }));
}

function optionNames() {
  return screen.getAllByRole('option').map((option) => option.textContent);
}

describe('getDependentOptions', () => {
  const child = fields[1];

  it('returns every option for a field without a parent', () => {
    expect(getDependentOptions(fields[0], '')).toBe(fields[0].options);
  });

  it('returns nothing while the parent is empty and only the parent\'s children otherwise', () => {
    expect(getDependentOptions(child, '')).toEqual([]);
    expect(getDependentOptions(child, '6').map((option) => option.label)).toEqual(['구매', '수입']);
    expect(getDependentOptions(child, 7).map((option) => option.label)).toEqual(['국내매출']);
    expect(getDependentOptions(child, '4')).toEqual([]);
  });
});

describe('PageSearchArea 부모·자식 선택 조건', () => {
  it('부모가 비어 있으면 자식은 선택할 수 없고 부모를 고르면 그 부모의 자식만 나온다', () => {
    render(<PageSearchArea detailFields={fields} />);
    openDetail();

    expect(screen.getByRole('combobox', { name: '분류2' })).toHaveAttribute('aria-disabled', 'true');

    choose('분류1', '매입처');
    const child = screen.getByRole('combobox', { name: '분류2' });
    expect(child).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.mouseDown(child);
    expect(optionNames()).toEqual(['전체', '구매', '수입']);
    fireEvent.click(screen.getByRole('option', { name: '수입' }));
    expect(screen.getByRole('combobox', { name: '분류2' })).toHaveTextContent('수입');
  });

  it('부모가 바뀌면 자식을 초기화하고 전체로 돌아가면 자식을 다시 잠근다', () => {
    const onValuesChange = vi.fn();
    render(
      <PageSearchArea
        detailFields={fields}
        defaultValues={{ kind1: '6', kind2: '11' }}
        onDetailValuesChange={onValuesChange}
      />,
    );
    openDetail();
    expect(screen.getByRole('combobox', { name: '분류2' })).toHaveTextContent('구매');

    choose('분류1', '매출처');
    expect(onValuesChange).toHaveBeenLastCalledWith({ kind1: '7', kind2: '' });
    expect(screen.getByRole('combobox', { name: '분류2' })).not.toHaveTextContent('구매');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '분류2' }));
    expect(optionNames()).toEqual(['전체', '국내매출']);
    fireEvent.click(screen.getByRole('option', { name: '국내매출' }));
    expect(onValuesChange).toHaveBeenLastCalledWith({ kind1: '7', kind2: '14' });

    choose('분류1', '전체');
    expect(onValuesChange).toHaveBeenLastCalledWith({ kind1: '', kind2: '' });
    expect(screen.getByRole('combobox', { name: '분류2' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('같은 부모를 다시 고르면 자식 값을 지우지 않는다', () => {
    const onValuesChange = vi.fn();
    render(
      <PageSearchArea
        detailFields={fields}
        defaultValues={{ kind1: '6', kind2: '11' }}
        onDetailValuesChange={onValuesChange}
      />,
    );
    openDetail();
    choose('분류1', '매입처');

    expect(screen.getByRole('combobox', { name: '분류2' })).toHaveTextContent('구매');
    expect(onValuesChange).not.toHaveBeenCalledWith(expect.objectContaining({ kind2: '' }));
  });

  it('부모의 부모가 바뀌면 여러 단계의 자식도 모두 초기화한다', () => {
    const chain: PageSearchField[] = [
      ...fields,
      {
        field: 'kind3', label: '분류3', type: 'select', searchSpan: 1, dependsOn: 'kind2',
        options: [{ value: '111', label: '구매 상세', parentValue: '11' }],
      },
    ];
    const onValuesChange = vi.fn();
    render(
      <PageSearchArea
        detailFields={chain}
        defaultValues={{ kind1: '6', kind2: '11', kind3: '111' }}
        onDetailValuesChange={onValuesChange}
      />,
    );
    openDetail();

    choose('분류1', '매출처');
    expect(onValuesChange).toHaveBeenLastCalledWith({ kind1: '7', kind2: '', kind3: '' });
    expect(screen.getByRole('combobox', { name: '분류3' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('부모 조건 칩을 제거하면 자식 조건도 함께 비우고 자식 칩도 사라진다', () => {
    const onValuesChange = vi.fn();
    const onSearch = vi.fn();
    const applied = { kind1: '6', kind2: '11' };
    render(
      <PageSearchArea
        detailFields={fields}
        detailValues={applied}
        appliedDetailValues={applied}
        onDetailValuesChange={onValuesChange}
        onDetailSearch={onSearch}
      />,
    );
    openDetail();
    expect(screen.getByText('분류1: 매입처')).toBeVisible();
    expect(screen.getByText('분류2: 구매')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '분류1 검색 조건 제거' }));

    expect(onValuesChange).toHaveBeenLastCalledWith({ kind1: '', kind2: '' });
    expect(screen.queryByText('분류1: 매입처')).not.toBeInTheDocument();
    expect(screen.queryByText('분류2: 구매')).not.toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(onSearch).toHaveBeenCalledWith({ kind1: '', kind2: '' });
  });

  it('자식 칩만 제거하면 부모 조건은 그대로 둔다', () => {
    const onValuesChange = vi.fn();
    const applied = { kind1: '6', kind2: '11' };
    render(
      <PageSearchArea
        detailFields={fields}
        detailValues={applied}
        appliedDetailValues={applied}
        onDetailValuesChange={onValuesChange}
      />,
    );
    openDetail();
    fireEvent.click(screen.getByRole('button', { name: '분류2 검색 조건 제거' }));

    expect(onValuesChange).toHaveBeenLastCalledWith({ kind1: '6', kind2: '' });
    expect(screen.getByText('분류1: 매입처')).toBeVisible();
  });

  it('조회할 때 부모 없이 남은 자식 값은 보내지 않는다', () => {
    const onSearch = vi.fn();
    render(
      <PageSearchArea
        detailFields={fields}
        detailValues={{ kind2: '11' }}
        onDetailSearch={onSearch}
      />,
    );
    openDetail();
    fireEvent.click(screen.getByRole('button', { name: '조회' }));

    expect(onSearch).toHaveBeenCalledWith({ kind2: '' });
  });

  it('부모·자식 속성이 없는 선택 조건은 서로 영향을 주지 않는다', () => {
    const independent: PageSearchField[] = [
      { field: 'a', label: '구분A', type: 'select', searchSpan: 1, options: [{ value: '1', label: '하나' }, { value: '2', label: '둘' }] },
      { field: 'b', label: '구분B', type: 'select', searchSpan: 1, options: [{ value: '3', label: '셋' }] },
    ];
    const onValuesChange = vi.fn();
    render(
      <PageSearchArea
        detailFields={independent}
        defaultValues={{ a: '1', b: '3' }}
        onDetailValuesChange={onValuesChange}
      />,
    );
    openDetail();
    choose('구분A', '둘');

    expect(onValuesChange).toHaveBeenLastCalledWith({ a: '2', b: '3' });
    expect(screen.getByRole('combobox', { name: '구분B' })).not.toHaveAttribute('aria-disabled', 'true');
  });
});
