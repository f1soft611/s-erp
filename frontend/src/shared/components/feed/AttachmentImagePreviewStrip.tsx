import { Box, Stack, Typography } from '@mui/material';

export type AttachmentImagePreviewItem = {
  id: string;
  name: string;
  previewUrl?: string;
  previewError?: string;
};

type AttachmentImagePreviewStripProps = {
  images: AttachmentImagePreviewItem[];
  onOpenImage: (image: { src: string; alt: string }) => void;
  testId?: string;
};

/** 댓글 이미지 미리보기(TiptapCommentThread)와 같은 모양으로 첨부 이미지를 첨부 목록 위에 보여 준다. */
export function AttachmentImagePreviewStrip({
  images,
  onOpenImage,
  testId = 'attachment-image-previews',
}: AttachmentImagePreviewStripProps) {
  if (images.length === 0) return null;

  return (
    <Box data-testid={testId} sx={{ maxWidth: '100%' }}>
      {images.some((image) => image.previewUrl) && (
        <Box sx={{ width: '100%', height: 76, overflow: 'hidden', maxWidth: '100%' }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ height: '100%', width: '100%', overflow: 'hidden', alignItems: 'center' }}
          >
            {images.map((image, index) =>
              image.previewUrl ? (
                <Box
                  key={image.id}
                  component="button"
                  type="button"
                  aria-label={`이미지 미리보기 ${index + 1}: ${image.name}`}
                  onClick={() => onOpenImage({ src: image.previewUrl ?? '', alt: image.name })}
                  sx={{
                    display: 'block',
                    flexShrink: 0,
                    width: 112,
                    height: 76,
                    p: 0,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    overflow: 'hidden',
                    bgcolor: 'background.paper',
                    cursor: 'pointer',
                  }}
                >
                  <Box
                    component="img"
                    src={image.previewUrl}
                    alt={image.name}
                    sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </Box>
              ) : null,
            )}
          </Stack>
        </Box>
      )}
      {images.map((image) =>
        image.previewError ? (
          <Typography
            key={`${image.id}-preview-error`}
            role="alert"
            color="error"
            variant="body2"
            sx={{ mt: 0.5 }}
          >
            {image.previewError}
          </Typography>
        ) : null,
      )}
    </Box>
  );
}
