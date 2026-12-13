import type { ReactNode } from 'react';
import type { SvgIconComponent } from '@mui/icons-material';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import SecurityOutlined from '@mui/icons-material/SecurityOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import BuildOutlined from '@mui/icons-material/BuildOutlined';
import VpnKeyOutlined from '@mui/icons-material/VpnKeyOutlined';
import WarehouseOutlined from '@mui/icons-material/WarehouseOutlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import PointOfSaleOutlined from '@mui/icons-material/PointOfSaleOutlined';
import FactoryOutlined from '@mui/icons-material/FactoryOutlined';
import EngineeringOutlined from '@mui/icons-material/EngineeringOutlined';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import BiotechOutlined from '@mui/icons-material/BiotechOutlined';
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import AccountBalanceOutlined from '@mui/icons-material/AccountBalanceOutlined';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import RequestQuoteOutlined from '@mui/icons-material/RequestQuoteOutlined';
import GavelOutlined from '@mui/icons-material/GavelOutlined';
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import HealthAndSafetyOutlined from '@mui/icons-material/HealthAndSafetyOutlined';
import ConstructionOutlined from '@mui/icons-material/ConstructionOutlined';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import QrCode2Outlined from '@mui/icons-material/QrCode2Outlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import StorageOutlined from '@mui/icons-material/StorageOutlined';
import BugReportOutlined from '@mui/icons-material/BugReportOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import PendingActionsOutlined from '@mui/icons-material/PendingActionsOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';

export type ModuleIconFontSize = 'inherit' | 'small' | 'medium' | 'large';

type ModuleIconDefinition = {
  value: string;
  label: string;
  Icon: SvgIconComponent;
};

const MODULE_ICON_DEFINITIONS: ModuleIconDefinition[] = [
  { value: 'Settings', label: 'Settings', Icon: SettingsOutlined },
  { value: 'Folder', label: 'Folder', Icon: FolderOutlined },
  { value: 'Dashboard', label: 'Dashboard', Icon: DashboardOutlined },
  { value: 'Inventory', label: 'Inventory', Icon: Inventory2Outlined },
  { value: 'People', label: 'People', Icon: PeopleOutlined },
  { value: 'Business', label: 'Business', Icon: BusinessOutlined },
  { value: 'AdminPanelSettings', label: 'AdminPanelSettings', Icon: AdminPanelSettingsOutlined },
  { value: 'ListAlt', label: 'ListAlt', Icon: ListAltOutlined },
  { value: 'FileText', label: 'FileText', Icon: DescriptionOutlined },
  { value: 'ClipboardCheck', label: 'ClipboardCheck', Icon: FactCheckOutlined },
  { value: 'CheckCircle', label: 'CheckCircle', Icon: CheckCircleOutlined },
  { value: 'Notifications', label: 'Notifications', Icon: NotificationsOutlined },
  { value: 'Assignment', label: 'Assignment', Icon: AssignmentOutlined },
  { value: 'Security', label: 'Security', Icon: SecurityOutlined },
  { value: 'CalendarMonth', label: 'CalendarMonth', Icon: CalendarMonthOutlined },
  { value: 'ShoppingCart', label: 'ShoppingCart', Icon: ShoppingCartOutlined },
  { value: 'Groups', label: 'Groups', Icon: GroupsOutlined },
  { value: 'Build', label: 'Build', Icon: BuildOutlined },
  { value: 'VpnKey', label: 'VpnKey', Icon: VpnKeyOutlined },
  { value: 'Warehouse', label: 'Warehouse', Icon: WarehouseOutlined },
  { value: 'LocalShipping', label: 'LocalShipping', Icon: LocalShippingOutlined },
  { value: 'ReceiptLong', label: 'ReceiptLong', Icon: ReceiptLongOutlined },
  { value: 'PointOfSale', label: 'PointOfSale', Icon: PointOfSaleOutlined },
  { value: 'Factory', label: 'Factory', Icon: FactoryOutlined },
  { value: 'Engineering', label: 'Engineering', Icon: EngineeringOutlined },
  { value: 'Science', label: 'Science', Icon: ScienceOutlined },
  { value: 'Biotech', label: 'Biotech', Icon: BiotechOutlined },
  { value: 'QueryStats', label: 'QueryStats', Icon: QueryStatsOutlined },
  { value: 'TrendingUp', label: 'TrendingUp', Icon: TrendingUpOutlined },
  { value: 'AccountBalance', label: 'AccountBalance', Icon: AccountBalanceOutlined },
  { value: 'AccountBalanceWallet', label: 'AccountBalanceWallet', Icon: AccountBalanceWalletOutlined },
  { value: 'RequestQuote', label: 'RequestQuote', Icon: RequestQuoteOutlined },
  { value: 'Gavel', label: 'Gavel', Icon: GavelOutlined },
  { value: 'VerifiedUser', label: 'VerifiedUser', Icon: VerifiedUserOutlined },
  { value: 'Badge', label: 'Badge', Icon: BadgeOutlined },
  { value: 'School', label: 'School', Icon: SchoolOutlined },
  { value: 'HealthAndSafety', label: 'HealthAndSafety', Icon: HealthAndSafetyOutlined },
  { value: 'Construction', label: 'Construction', Icon: ConstructionOutlined },
  { value: 'Category', label: 'Category', Icon: CategoryOutlined },
  { value: 'QrCode', label: 'QrCode', Icon: QrCode2Outlined },
  { value: 'SupportAgent', label: 'SupportAgent', Icon: SupportAgentOutlined },
  { value: 'Event', label: 'Event', Icon: EventOutlined },
  { value: 'History', label: 'History', Icon: HistoryOutlined },
  { value: 'Storage', label: 'Storage', Icon: StorageOutlined },
  { value: 'BugReport', label: 'BugReport', Icon: BugReportOutlined },
  { value: 'Rule', label: 'Rule', Icon: RuleOutlined },
  { value: 'Checklist', label: 'Checklist', Icon: ChecklistOutlined },
  { value: 'TaskAlt', label: 'TaskAlt', Icon: TaskAltOutlined },
  { value: 'PendingActions', label: 'PendingActions', Icon: PendingActionsOutlined },
  { value: 'Flag', label: 'Flag', Icon: FlagOutlined },
  { value: 'Warning', label: 'Warning', Icon: WarningAmberOutlined },
  { value: 'Help', label: 'Help', Icon: HelpOutlineOutlined },
];

export const MODULE_ICON_OPTIONS = MODULE_ICON_DEFINITIONS.map(({ value, label }) => ({
  value,
  label,
}));

const MODULE_ICON_MAP: Record<string, SvgIconComponent> = Object.fromEntries(
  MODULE_ICON_DEFINITIONS.map(({ value, Icon }) => [value, Icon]),
);

export const getModuleIcon = (
  name: string | undefined,
  fontSize: ModuleIconFontSize = 'medium',
): ReactNode => {
  const Icon = name ? MODULE_ICON_MAP[name] : undefined;
  return Icon ? <Icon fontSize={fontSize} /> : undefined;
};
