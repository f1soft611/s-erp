import { useEffect, useMemo, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import { Alert, Box, Paper, Tab, Tabs } from '@mui/material';
import { COMMON_DIALOG_BODY_PADDING } from '../../../../shared/components/commonDialogLayout';
import { PageHeader } from '../../../../shared/components/PageHeader';
import { PageMessageSlot } from '../../../../shared/components/PageMessageSlot';
import type { PermissionActionGroupDefinition } from '../../../../shared/components/PermissionGroup';
import { UnsavedChangesConfirmDialog } from '../../../../shared/components/UnsavedChangesConfirmDialog';
import { useUnsavedChangesBeforeUnload } from '../../../../shared/hooks/useUnsavedChangesBeforeUnload';
import type { MenuPermission, ModuleItem, PageContent } from '../../../dashboard/types/dashboard';
import { formatOccurredAt } from '../../../settings/system/history/data/accessHistoryFormat';
import { WorkStandardBasicInfo } from '../components/WorkStandardBasicInfo';
import { WorkStandardFormulaTab } from '../components/WorkStandardFormulaTab';
import { WorkStandardProcessTab } from '../components/WorkStandardProcessTab';
import { WorkStandardReviseDialog } from '../components/WorkStandardReviseDialog';
import { WorkStandardSetProductTab, WorkStandardSubMaterialTab } from '../components/WorkStandardSubMaterialTab';
import { FORMULA_BOM_TYPE_CODES, SUB_MATERIAL_BOM_TYPE_CODES } from '../data/workStandard.data';
import { useWorkStandardEditor } from '../hooks/useWorkStandardEditor';
import type { WorkStandardEditorMode, WorkStandardItem } from '../types/workStandard.types';

export type WorkStandardEmbeddedActionState = {
  canSave: boolean;
  saveDisabled: boolean;
  canDelete: boolean;
  deleteDisabled: boolean;
  saving: boolean;
  save: () => void;
  remove: () => void;
};

type Props = {
  selectedModule: ModuleItem;
  currentMenuName: string;
  content: PageContent;
  breadcrumbItems: string[];
  selectedMenuPermissions?: MenuPermission;
  /** 'view'는 읽기 전용, 'edit'는 저장된 작업표준서 수정·버전 갱신, 'create'는 신규 등록 */
  mode?: WorkStandardEditorMode;
  workStandardId?: number | null;
  copyFromId?: number | null;
  /** 저장된 작업표준서(상세·수정)에서 복사를 요청한다. 상위가 모드를 전환한다. */
  onRequestCopy?: (workStandardId: number) => void;
  /** 상세보기(읽기 전용)에서 버전 갱신을 요청한다. 상위가 편집 가능한 창으로 전환한다. */
  onRequestRevise?: (workStandardId: number) => void;
  /** 현황의 상세·수정 창 안에서 재사용할 때 페이지 헤더와 이탈 가드를 숨긴다. */
  embedded?: boolean;
  onSaved?: (item: WorkStandardItem) => void;
  /** 버전 갱신으로 새 Revision이 만들어진 뒤 호출한다. */
  onRevised?: (item: WorkStandardItem) => void;
  onDeleted?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onEmbeddedActionsChange?: (state: WorkStandardEmbeddedActionState | null) => void;
};

const TAB_IDS = ['process', 'formula', 'sub', 'set'] as const;

/** 등록·변경자는 `이름(로그인코드)`로 보여 주고, 이름을 찾지 못하면 저장된 값을 그대로 보여 준다. */
function auditActor(name: string | undefined, loginCode: string | undefined, fallback: string): string {
  const label = name?.trim();
  if (!label) return fallback;
  const code = loginCode?.trim();
  return code ? `${label}(${code})` : label;
}

export function WorkStandardCreatePage({
  selectedModule,
  currentMenuName,
  content,
  breadcrumbItems,
  selectedMenuPermissions,
  mode = 'create',
  workStandardId = null,
  copyFromId = null,
  onRequestCopy,
  onRequestRevise,
  embedded = false,
  onSaved,
  onRevised,
  onDeleted,
  onDirtyChange,
  onEmbeddedActionsChange,
}: Props) {
  const isReadOnly = mode === 'view';
  const canWrite = Boolean(selectedMenuPermissions?.create || selectedMenuPermissions?.update);
  const canDelete = Boolean(selectedMenuPermissions?.delete);
  const editor = useWorkStandardEditor({
    mode,
    workStandardId,
    copyFromId,
    onSaved,
    onRevised,
    onDeleted,
  });
  const [tabIndex, setTabIndex] = useState(0);

  const disabled = isReadOnly || !canWrite || editor.saving || editor.loading;
  const isChild = editor.itemKind === 'child';

  useUnsavedChangesBeforeUnload(editor.dirty && !isReadOnly);
  useEffect(() => {
    onDirtyChange?.(editor.dirty);
  }, [editor.dirty, onDirtyChange]);

  // 이미 저장된 작업표준서(수정)는 변경이 있을 때만 저장할 수 있다. 신규·복사는 항상 저장할 수 있다.
  const isSavedStandard = mode !== 'create' || editor.loaded !== null;
  const saveDisabled = editor.saving || editor.loading || (isSavedStandard && !editor.dirty);
  const deleteDisabled = editor.saving || editor.loading || editor.loaded === null;
  const { save, remove, startNew, reload, copyCurrent, reviseCurrent } = editor;
  const canSearch = Boolean(selectedMenuPermissions?.create);
  const copyDisabled =
    editor.saving ||
    editor.loading ||
    (mode === 'create'
      ? !canWrite || editor.header.materialId === null
      : !canWrite || editor.loaded === null || !onRequestCopy);
  const reviseDisabled =
    !canWrite ||
    editor.saving ||
    editor.loading ||
    editor.loaded === null ||
    !editor.loadedIsLatest ||
    (isReadOnly && !onRequestRevise);
  const handleCopy = () => {
    if (mode === 'create') copyCurrent();
    else if (editor.loaded) onRequestCopy?.(editor.loaded.workStandardId);
  };
  const handleRevise = () => {
    if (!isReadOnly) reviseCurrent();
    else if (editor.loaded) onRequestRevise?.(editor.loaded.workStandardId);
  };

  const actions = useMemo<PermissionActionGroupDefinition[]>(
    () => [
      {
        key: 'write',
        actions: [
          {
            label: '신규',
            icon: NoteAddOutlinedIcon,
            visible: canWrite && !embedded && !isReadOnly,
            disabled: editor.saving,
            onClick: () => void startNew(),
          },
          {
            label: '조회',
            icon: SearchIcon,
            visible: canSearch && !embedded && !isReadOnly,
            disabled: editor.saving || editor.loading || editor.loaded === null,
            onClick: () => void reload(),
          },
          {
            label: '저장',
            icon: SaveIcon,
            saving: editor.saving,
            visible: canWrite && !isReadOnly,
            disabled: saveDisabled,
            onClick: () => void save(),
          },
        ],
      },
      {
        key: 'delete',
        actions: [
          {
            label: '삭제',
            icon: DeleteForeverOutlinedIcon,
            visible: canDelete && !isReadOnly && mode === 'edit',
            disabled: deleteDisabled,
            onClick: () => void remove(),
          },
        ],
      },
    ],
    [canDelete, canSearch, canWrite, deleteDisabled, editor.loaded, editor.loading, editor.saving, embedded, isReadOnly, mode, reload, remove, save, saveDisabled, startNew],
  );

  useEffect(() => {
    if (!embedded || !onEmbeddedActionsChange) return;
    onEmbeddedActionsChange({
      canSave: canWrite && !isReadOnly,
      saveDisabled,
      canDelete: canDelete && !isReadOnly && mode === 'edit',
      deleteDisabled,
      saving: editor.saving,
      save: () => void save(),
      remove: () => void remove(),
    });
  }, [canDelete, canWrite, deleteDisabled, editor.saving, embedded, isReadOnly, mode, onEmbeddedActionsChange, remove, save, saveDisabled]);

  useEffect(
    () => () => {
      onEmbeddedActionsChange?.(null);
    },
    [onEmbeddedActionsChange],
  );

  const groupName = editor.groupSource?.materialName ?? '';
  const groupLabel = editor.groupSource ? `${groupName} (Rev ${editor.groupSource.revision})` : '';
  const processGroupNotice = isChild && editor.groupSource
    ? `상위 품군 "${groupName}" Rev ${editor.groupSource.revision}의 공정 ${editor.groupSource.processRows.length}건은 읽기 전용입니다. 수정은 품군에서 합니다.${
        editor.groupNewer ? ` 품군에 새 Revision(Rev ${editor.groupSource.latestRevision})이 있습니다.` : ''
      }`
    : undefined;
  const formulaNotice = isChild && editor.groupSource
    ? `상위 품군 "${groupName}" Rev ${editor.groupSource.revision}의 배합비입니다. 수정·추가는 품군에서 합니다.`
    : isChild
      ? '상위 품군의 작업표준서가 아직 등록되지 않았습니다. 품군 작업표준서를 먼저 등록해 주세요.'
      : undefined;
  const formulaBomTypeOptions = useMemo(
    () => editor.bomTypeOptions.filter((option) => FORMULA_BOM_TYPE_CODES.includes(String(option.value))),
    [editor.bomTypeOptions],
  );
  const subBomTypeOptions = useMemo(
    () => editor.bomTypeOptions.filter((option) => SUB_MATERIAL_BOM_TYPE_CODES.includes(String(option.value))),
    [editor.bomTypeOptions],
  );
  const tabLabels = [
    `공정절차 (${editor.counts.process})`,
    `배합비 (${editor.counts.formula})`,
    `부재료 (${editor.counts.sub})`,
    `셋트제품 (${editor.counts.set})`,
  ];
  const auditText = editor.loaded
    ? `등록: ${auditActor(editor.loaded.createdByName, editor.loaded.createdByLoginCode, editor.loaded.createdBy)} ${formatOccurredAt(editor.loaded.createdAt)} · 변경: ${auditActor(editor.loaded.updatedByName, editor.loaded.updatedByLoginCode, editor.loaded.updatedBy)} ${formatOccurredAt(editor.loaded.updatedAt)}`
    : undefined;

  return (
    <Box
      sx={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      {embedded ? null : (
        <PageHeader
          breadcrumbItems={
            breadcrumbItems.length ? breadcrumbItems : [selectedModule.name, currentMenuName]
          }
          description={content.description}
          actionGroups={actions}
        />
      )}
      <Box
        sx={{
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          gap: 2,
          minHeight: 0,
          minWidth: 0,
          overflowX: 'hidden',
          overflowY: 'auto',
          ...(embedded ? COMMON_DIALOG_BODY_PADDING : { px: 2, pt: 2, pb: 2 }),
        }}
      >
        {/* 상단 메시지는 우선순위대로 하나만: 조회 오류 → 처리 오류 → 입력 검증 → 안내 */}
        <PageMessageSlot>
          {editor.loadError ? <Alert severity="error">{editor.loadError}</Alert> : null}
          {editor.lookupError ? <Alert severity="error">{editor.lookupError}</Alert> : null}
          {editor.error ? (
            <Alert severity="error" onClose={editor.clearError}>
              {editor.error}
            </Alert>
          ) : null}
          {editor.validationMessages.length > 0 ? (
            <Alert severity="error">
              <Box component="ul" sx={{ my: 0, pl: 2 }}>
                {editor.validationMessages.map((message, index) => (
                  <li key={`${index}-${message}`}>{message}</li>
                ))}
              </Box>
            </Alert>
          ) : null}
          {editor.notice ? <Alert severity="info">{editor.notice}</Alert> : null}
          {!canWrite && !isReadOnly ? (
            <Alert severity="info">조회 권한만 있어 작업표준서를 수정할 수 없습니다.</Alert>
          ) : null}
        </PageMessageSlot>
        <WorkStandardBasicInfo
          header={editor.header}
          onChange={editor.changeHeader}
          onSelectMaterial={(option) => void editor.selectMaterial(option)}
          changeTypeOptions={editor.changeTypeOptions}
          commonCodeLoading={editor.commonCodeLoading}
          validationMessages={editor.validationMessages}
          disabled={disabled}
          materialLocked={mode !== 'create'}
          revising={mode === 'edit' || editor.loaded !== null}
          itemKind={editor.itemKind}
          groupLabel={groupLabel}
          auditText={auditText}
          onCopy={handleCopy}
          copyDisabled={copyDisabled}
          onRevise={handleRevise}
          reviseDisabled={reviseDisabled}
        />
        <Paper
          variant="outlined"
          sx={{
            display: 'flex',
            flex: '1 0 auto',
            flexDirection: 'column',
            minHeight: 420,
            minWidth: 0,
            overflow: 'hidden',
            borderRadius: 1,
          }}
        >
          <Tabs
            value={tabIndex}
            onChange={(_event, value: number) => setTabIndex(value)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="작업표준서 상세 탭"
            sx={{ borderBottom: 1, borderColor: 'divider', px: 1, minHeight: 44 }}
          >
            {tabLabels.map((label, index) => (
              <Tab
                key={TAB_IDS[index]}
                label={label}
                id={`work-standard-tab-${index}`}
                aria-controls={`work-standard-tabpanel-${index}`}
                sx={{ minHeight: 44 }}
              />
            ))}
          </Tabs>
          {TAB_IDS.map((tabId, index) => (
            <Box
              key={tabId}
              role="tabpanel"
              id={`work-standard-tabpanel-${index}`}
              aria-labelledby={`work-standard-tab-${index}`}
              hidden={tabIndex !== index}
              sx={{
                display: tabIndex === index ? 'flex' : 'none',
                flex: 1,
                flexDirection: 'column',
                minHeight: 0,
                minWidth: 0,
                p: 2,
              }}
            >
              {index === 0 ? (
                <WorkStandardProcessTab
                  key={`process-${editor.loadKey}`}
                  rows={editor.baseRows.process}
                  formulaRows={editor.formulaRows}
                  inputLinkable={!isChild}
                  disabled={disabled}
                  validationAttempt={editor.validationAttempt}
                  groupNotice={processGroupNotice}
                  onRowsChange={editor.trackProcess}
                />
              ) : null}
              {index === 1 ? (
                <WorkStandardFormulaTab
                  key={`formula-${editor.loadKey}`}
                  rows={editor.baseRows.formula}
                  disabled={disabled}
                  readOnlyNotice={formulaNotice}
                  bomTypeOptions={formulaBomTypeOptions}
                  onRowsChange={editor.trackFormula}
                />
              ) : null}
              {index === 2 ? (
                <WorkStandardSubMaterialTab
                  key={`sub-${editor.loadKey}`}
                  subMaterialRows={editor.baseRows.sub}
                  processRows={editor.processRows}
                  bomTypeOptions={subBomTypeOptions}
                  disabled={disabled}
                  onSubMaterialRowsChange={editor.trackSub}
                />
              ) : null}
              {index === 3 ? (
                <WorkStandardSetProductTab
                  key={`set-${editor.loadKey}`}
                  setProductRows={editor.baseRows.set}
                  processRows={editor.processRows}
                  bomTypeOptions={subBomTypeOptions}
                  disabled={disabled}
                  materialDivisionCode={editor.header.materialDivisionCode}
                  onSetProductRowsChange={editor.trackSet}
                />
              ) : null}
            </Box>
          ))}
        </Paper>
      </Box>
      {embedded ? null : <WorkStandardRouteLeaveGuard when={editor.dirty && !isReadOnly} />}
      <WorkStandardReviseDialog
        open={editor.reviseOpen}
        options={editor.reviseChangeTypeOptions}
        pending={editor.revisePending}
        error={editor.reviseError}
        onConfirm={(values) => void editor.confirmRevise(values)}
        onClose={editor.closeRevise}
      />
      {editor.dialog}
    </Box>
  );
}

function WorkStandardRouteLeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(when);
  return (
    <UnsavedChangesConfirmDialog
      open={blocker.state === 'blocked'}
      description="저장되지 않은 작업표준서 내용이 있습니다. 이동하면 입력 내용이 사라집니다. 이동하시겠습니까?"
      cancelLabel="계속 작성"
      continueLabel="변경사항 버리고 이동"
      onCancel={() => {
        if (blocker.state === 'blocked') blocker.reset();
      }}
      onContinue={() => {
        if (blocker.state === 'blocked') blocker.proceed();
      }}
    />
  );
}
