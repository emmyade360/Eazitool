import { ToolPage } from '@/components/tool/ToolPage';
import { ImageResizer } from '@/features/image-tools/ui/ImageResizer';
import { toolMetadata } from '@/lib/tools/registry';

export const metadata = toolMetadata('image-resizer');

export default function ImageResizerPage() {
  return (
    <ToolPage
      id="image-resizer"
      width="xl"
      chips={['Exact width × height', 'Enlarge up to 4×', 'Compress to 20 KB, 50 KB, 100 KB', 'JAMB & NYSC uploads']}
    >
      <ImageResizer />
    </ToolPage>
  );
}
