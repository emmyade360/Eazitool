import { ToolPage } from '@/components/tool/ToolPage';
import { ImageConverter } from '@/features/image-tools/ui/ImageConverter';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('image-converter');

export default function ImageConverterPage() {
  return (
    <ToolPage id="image-converter" width="xl" chips={['PNG ↔ JPG', 'HEIC to JPG', 'WebP to JPG', 'Any image to WebP', 'AVIF, GIF, TIFF, SVG']}>
      <ImageConverter />
    </ToolPage>
  );
}
