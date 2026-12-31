import type { SvgIconComponent } from '@mui/icons-material';
import ArchitectureOutlinedIcon from '@mui/icons-material/ArchitectureOutlined';
import AudioFileOutlinedIcon from '@mui/icons-material/AudioFileOutlined';
import BrushOutlinedIcon from '@mui/icons-material/BrushOutlined';
import CodeOutlinedIcon from '@mui/icons-material/CodeOutlined';
import CoPresentOutlinedIcon from '@mui/icons-material/CoPresentOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import FolderZipOutlinedIcon from '@mui/icons-material/FolderZipOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import SettingsApplicationsOutlinedIcon from '@mui/icons-material/SettingsApplicationsOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import TextSnippetOutlinedIcon from '@mui/icons-material/TextSnippetOutlined';
import VideoFileOutlinedIcon from '@mui/icons-material/VideoFileOutlined';

export type AttachmentIconMeta = {
  bg: string;
  color: string;
  label: string;
  icon: SvgIconComponent;
};

type FileType = Omit<AttachmentIconMeta, 'label'> & { extensions: string[] };

// 아이콘과 색은 파일 유형별로 하나다. 새 확장자는 해당 유형의 extensions 에만 추가한다.
const fileTypes: FileType[] = [
  { extensions: ['pdf'], icon: PictureAsPdfOutlinedIcon, bg: '#fecaca', color: '#991b1b' },
  { extensions: ['xls', 'xlsx', 'xlsm', 'xlsb', 'xltx', 'csv', 'tsv', 'ods', 'cell'], icon: TableChartOutlinedIcon, bg: '#bbf7d0', color: '#166534' },
  { extensions: ['doc', 'docx', 'docm', 'dotx', 'rtf', 'odt'], icon: DescriptionOutlinedIcon, bg: '#bfdbfe', color: '#1d4ed8' },
  { extensions: ['hwp', 'hwpx', 'hwt'], icon: DescriptionOutlinedIcon, bg: '#cffafe', color: '#0e7490' },
  { extensions: ['ppt', 'pptx', 'pptm', 'ppsx', 'pps', 'potx', 'odp', 'show'], icon: CoPresentOutlinedIcon, bg: '#fed7aa', color: '#b45309' },
  { extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'tif', 'tiff', 'heic', 'heif', 'avif', 'ico'], icon: ImageOutlinedIcon, bg: '#ddd6fe', color: '#5b21b6' },
  { extensions: ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'webm', 'm4v', 'flv', 'mpg', 'mpeg'], icon: VideoFileOutlinedIcon, bg: '#fbcfe8', color: '#9d174d' },
  { extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'wma', 'amr'], icon: AudioFileOutlinedIcon, bg: '#f5d0fe', color: '#86198f' },
  { extensions: ['zip', '7z', 'rar', 'tar', 'gz', 'tgz', 'alz', 'egg'], icon: FolderZipOutlinedIcon, bg: '#fef08a', color: '#854d0e' },
  { extensions: ['txt', 'log', 'md', 'ini', 'conf'], icon: TextSnippetOutlinedIcon, bg: '#e5e7eb', color: '#374151' },
  { extensions: ['html', 'htm', 'css', 'js', 'jsx', 'ts', 'tsx', 'java', 'py', 'c', 'cpp', 'cs', 'sh', 'bat', 'ps1', 'json', 'xml', 'yml', 'yaml'], icon: CodeOutlinedIcon, bg: '#c7d2fe', color: '#3730a3' },
  { extensions: ['sql', 'db', 'dbf', 'mdb', 'accdb', 'bak', 'dmp'], icon: StorageOutlinedIcon, bg: '#99f6e4', color: '#115e59' },
  { extensions: ['eml', 'msg'], icon: EmailOutlinedIcon, bg: '#bae6fd', color: '#075985' },
  { extensions: ['dwg', 'dxf', 'stp', 'step', 'igs', 'iges', 'stl'], icon: ArchitectureOutlinedIcon, bg: '#d9f99d', color: '#3f6212' },
  { extensions: ['psd', 'ai', 'eps', 'indd', 'fig', 'sketch', 'xd'], icon: BrushOutlinedIcon, bg: '#fde68a', color: '#92400e' },
  { extensions: ['exe', 'msi', 'apk', 'ipa', 'dmg', 'jar', 'war'], icon: SettingsApplicationsOutlinedIcon, bg: '#d6d3d1', color: '#44403c' },
];

export function getAttachmentExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return (dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase()) || 'file';
}

export function getAttachmentIconMeta(fileName: string): AttachmentIconMeta {
  const extension = getAttachmentExtension(fileName);
  const type = fileTypes.find((item) => item.extensions.includes(extension));

  if (!type) {
    return { bg: '#e2e8f0', color: '#475569', label: 'FILE', icon: InsertDriveFileOutlinedIcon };
  }

  const { bg, color, icon } = type;
  return { bg, color, icon, label: extension.toUpperCase() };
}
