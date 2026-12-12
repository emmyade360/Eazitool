import { Scaling } from 'lucide-react';
import { ImageToolPage } from '@/features/image-tools/ui/ImageToolPage';
import { ImageResizer } from '@/features/image-tools/ui/ImageResizer';

export default function ImageResizerPage() {
  return (
    <ImageToolPage
      icon={Scaling}
      title="Image Resizer"
      subtitle="Resize, enlarge, or compress a photo to an exact KB size."
      chips={['Exact width × height', 'Enlarge up to 4×', 'Compress to 20 KB, 50 KB, 100 KB', 'JAMB & NYSC uploads']}
    >
      <ImageResizer />
    </ImageToolPage>
  );
}
