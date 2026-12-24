import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import type { WidgetKey } from '../data/widgetCatalog';
import { byPosition, spanOf, type WidgetItem } from '../data/widgetLayout';

const WIDE = '@container (min-width: 760px)';

/** 본문이 좁으면 (y, x) 순서의 한 줄, 넓으면 저장한 좌표의 3칸 격자로 보여 준다. */
export function WidgetBoard({ layout, render }: { layout: WidgetItem[]; render: (key: WidgetKey) => ReactNode }) {
  return (
    <Box sx={{ containerType: 'inline-size' }}>
      <Box sx={{
        display: 'flex', flexDirection: 'column', gap: 2,
        [WIDE]: { display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gridAutoRows: '168px' },
      }}>
        {[...layout].sort(byPosition).map((item) => {
          const [width, height] = spanOf(item.key);
          return (
            <Box key={item.key} data-widget={item.key} sx={{
              minWidth: 0, minHeight: 0,
              [WIDE]: { gridColumn: `${item.x + 1} / span ${width}`, gridRow: `${item.y + 1} / span ${height}` },
            }}>
              {render(item.key)}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
