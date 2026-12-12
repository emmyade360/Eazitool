import { getCVTemplateTheme, type CVTemplateDefinition } from '@/features/cv/shared/cv-document';
import { cn } from '@/lib/utils';

function photoShapeClass(shape: CVTemplateDefinition['design']['photoShape']) {
  return shape === 'circle' ? 'rounded-full' : shape === 'rounded' ? 'rounded-md' : 'rounded-sm';
}

/** A miniature of a template's layout in its own colours, drawn with plain boxes. */
export function TemplateThumbnail({ template }: { template: CVTemplateDefinition }) {
  const theme = getCVTemplateTheme(template.id);
  const design = template.design;
  const isDarkHeader = ['banner', 'diagonal'].includes(design.headerStyle);
  const isSidebar = ['sidebar-left', 'sidebar-right'].includes(design.bodyStyle);
  const isTwoColumn = design.bodyStyle === 'two-column' || design.bodyStyle === 'cards';
  const isTimeline = design.bodyStyle === 'timeline';
  const photoPosition = design.photoPlacement === 'none' ? 'top-left' : design.photoPlacement;
  const photoAtEnd = ['top-right', 'header-right'].includes(photoPosition);
  const photoInSidebar = photoPosition === 'sidebar-top';
  const rounded = design.sectionStyle === 'pill' || design.sectionStyle === 'capsule';
  const headerBackground =
    design.headerStyle === 'diagonal'
      ? `linear-gradient(125deg, ${theme.accentColor}, ${theme.headingColor})`
      : isDarkHeader
        ? theme.accentColor
        : design.headerStyle === 'panel' || design.headerStyle === 'boxed'
          ? theme.pageBackground
          : theme.panelBackground;

  return (
    <div className="p-3" style={{ backgroundColor: theme.pageBackground }} aria-hidden>
      <div className="overflow-hidden rounded-lg border shadow-sm" style={{ backgroundColor: theme.panelBackground, borderColor: theme.borderColor }}>
        <div
          className={cn('relative flex min-h-11 items-center gap-2 px-3', design.headerStyle === 'centered' && 'justify-center text-center')}
          style={{
            background: headerBackground,
            borderLeft: design.headerStyle === 'rail' ? `5px solid ${theme.accentColor}` : undefined,
            borderBottom: ['minimal', 'compact'].includes(design.headerStyle) ? `2px solid ${theme.borderColor}` : undefined,
            borderRadius: ['panel', 'boxed'].includes(design.headerStyle) ? '8px' : undefined,
          }}
        >
          {!photoInSidebar && (
            <span
              className={cn('h-5 w-5 shrink-0 border-2', photoShapeClass(design.photoShape), photoAtEnd && 'order-2 ml-auto')}
              style={{ borderColor: isDarkHeader ? '#FFFFFF' : theme.accentColor, opacity: photoPosition === 'inline' ? 0.55 : 1 }}
            />
          )}
          <div className={cn('space-y-1', photoAtEnd && 'order-1')}>
            <div className="h-1.5 w-16 rounded-full" style={{ backgroundColor: isDarkHeader ? '#FFFFFF' : theme.headingColor }} />
            <div className="h-1 w-10 rounded-full" style={{ backgroundColor: isDarkHeader ? '#FFFFFF99' : theme.mutedColor }} />
          </div>
        </div>
        <div className={cn('flex min-h-16 gap-2 p-2', design.bodyStyle === 'sidebar-right' && 'flex-row-reverse')}>
          {isSidebar && (
            <span className="w-1/4 rounded-sm" style={{ backgroundColor: theme.sidebarBackground ?? theme.accentColor }}>
              {photoInSidebar && (
                <span className={cn('mx-auto mt-2 block h-4 w-4 border-2', photoShapeClass(design.photoShape))} style={{ borderColor: theme.sidebarText ?? '#FFFFFF' }} />
              )}
            </span>
          )}
          <div
            className={cn('relative flex-1', isTwoColumn ? 'grid grid-cols-2 gap-1.5' : 'space-y-1.5', isTimeline && 'border-l-2 pl-2')}
            style={isTimeline ? { borderColor: theme.accentColor } : undefined}
          >
            {[0, 1, 2].map((line) => (
              <span
                key={line}
                className={cn(isTwoColumn ? 'h-6' : 'block h-1.5', design.sectionStyle === 'boxed' ? 'rounded border' : rounded ? 'rounded-full' : 'rounded-sm')}
                style={{
                  backgroundColor: rounded ? theme.accentColor : theme.borderColor,
                  borderColor: theme.borderColor,
                  width: isTwoColumn ? undefined : line === 1 ? '78%' : '100%',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
