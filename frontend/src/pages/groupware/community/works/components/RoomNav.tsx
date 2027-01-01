import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Star from '@mui/icons-material/Star';
import StarBorder from '@mui/icons-material/StarBorder';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import { Box, ButtonBase, IconButton, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { RoomColorMark } from '../../workspace/components/RoomColorMark';
import { navKey, type NavItem, type NavSection } from '../data/roomNav';

type Props = {
  sections: NavSection[];
  keyword: string;
  selectedKey: string | null;
  favorites: Set<string>;
  /** 관심 목록을 읽는 중에는 별을 누를 수 없다. */
  favoritesLoading: boolean;
  collapsed: string[];
  onToggleSection: (sectionId: string) => void;
  onToggleFavorite: (item: NavItem) => void;
  onSelect: (item: NavItem) => void;
  /** 방 id별 안 읽은 글 수. */
  unread?: Map<string, number>;
};

export function RoomNav({
  sections, keyword, selectedKey, favorites, favoritesLoading, collapsed, onToggleSection, onToggleFavorite, onSelect, unread,
}: Props) {
  const renderItem = (item: NavItem) => {
    const key = navKey(item);
    const selected = key === selectedKey;
    const starred = favorites.has(key);
    const count = unread?.get(item.id) ?? 0;
    return (
      <ListItem
        key={key}
        disablePadding
        secondaryAction={
          <IconButton
            size="small"
            edge="end"
            aria-label={`${item.name} 관심 ${starred ? '해제' : '등록'}`}
            aria-pressed={starred}
            disabled={favoritesLoading}
            onClick={() => onToggleFavorite(item)}
            sx={{ color: starred ? 'warning.main' : 'text.disabled' }}
          >
            {starred ? <Star fontSize="small" /> : <StarBorder fontSize="small" />}
          </IconButton>
        }
      >
        <ListItemButton selected={selected} onClick={() => onSelect(item)} sx={{ borderRadius: 1, minHeight: 40 }}>
          <ListItemIcon sx={{ minWidth: 32 }}>
            {item.type === 'ROOM' ? <RoomColorMark color={item.color} /> : <TableChartOutlined fontSize="small" />}
          </ListItemIcon>
          <ListItemText
            primary={item.name}
            title={item.name}
            slotProps={{ primary: { noWrap: true, sx: { fontWeight: selected || count > 0 ? 700 : 400 } } }}
          />
          {count > 0 ? (
            <Box
              component="span"
              aria-label={`새 글·변경 ${count}건`}
              sx={{ flexShrink: 0, ml: 0.5, minWidth: 20, px: 0.75, borderRadius: 10, bgcolor: 'error.main', color: 'error.contrastText', fontSize: 11, fontWeight: 700, lineHeight: '18px', textAlign: 'center' }}
            >
              {count > 99 ? '99+' : count}
            </Box>
          ) : null}
        </ListItemButton>
      </ListItem>
    );
  };

  return (
    <Box component="nav" aria-label="Works 목록">
      {sections.length === 0 && keyword.trim() ? (
        <Typography variant="body2" color="text.secondary" sx={{ px: 1, py: 1 }}>검색 결과가 없습니다.</Typography>
      ) : null}
      {sections.map((section) => {
        // 검색 결과는 접어 둔 상태와 상관없이 보여 준다.
        const open = section.id === 'search' || !collapsed.includes(section.id);
        return (
          <Box key={section.id} component="section" aria-label={section.title} sx={{ mb: 1 }}>
            <ButtonBase
              aria-expanded={open}
              disabled={section.id === 'search'}
              onClick={() => onToggleSection(section.id)}
              sx={{ width: '100%', minHeight: 28, px: 1, justifyContent: 'space-between', borderRadius: 1 }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{section.title}</Typography>
                {!open && section.items.some((item) => (unread?.get(item.id) ?? 0) > 0) ? (
                  <Box role="img" aria-label={`${section.title}에 안 읽은 글 있음`} sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'error.main' }} />
                ) : null}
              </Box>
              {section.id === 'search' ? null : open ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
            </ButtonBase>
            {open ? <List dense disablePadding>{section.items.map(renderItem)}</List> : null}
          </Box>
        );
      })}
    </Box>
  );
}
