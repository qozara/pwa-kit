import { useId, useState, type ReactNode } from 'react';
import { joinClassNames, renderIconSlot, type IconSlot, type SlotClassNames } from '../types.js';

export type SettingsSectionClassNames = SlotClassNames<
  'root' | 'header' | 'title' | 'description' | 'body'
>;

export interface SettingsSectionProps {
  title: string;
  description?: string;
  badge?: ReactNode;
  icon?: IconSlot;
  collapsible?: boolean;
  defaultOpen?: boolean;
  testId?: string;
  classNames?: SettingsSectionClassNames;
  children: ReactNode;
}

export function SettingsSection({
  title,
  description,
  badge,
  icon,
  collapsible = false,
  defaultOpen = true,
  testId,
  classNames,
  children,
}: SettingsSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = useId();
  const showBody = !collapsible || isOpen;

  return (
    <section
      data-testid={testId}
      className={joinClassNames('qzs-section', classNames?.root)}
    >
      {collapsible ? (
        <h3 style={{ margin: 0 }}>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={isOpen ? contentId : undefined}
            onClick={() => setIsOpen((prev) => !prev)}
            data-testid={testId ? `${testId}-toggle` : undefined}
            className={joinClassNames('qzs-section-header qzs-section-trigger', classNames?.header)}
          >
            <span className="qzs-section-heading">
              {icon ? <span aria-hidden="true">{renderIconSlot(icon)}</span> : null}
              <span style={{ display: 'block', minWidth: 0 }}>
                <span
                  className={joinClassNames('qzs-section-title', classNames?.title)}
                  style={{ display: 'block' }}
                >
                  {title}
                </span>
                {description ? (
                  <span
                    className={joinClassNames('qzs-section-desc', classNames?.description)}
                    style={{ display: 'block', fontWeight: 400 }}
                  >
                    {description}
                  </span>
                ) : null}
              </span>
            </span>
            <span className="qzs-actions" style={{ flexShrink: 0 }}>
              {badge}
              <span aria-hidden="true" className="qzs-muted">
                {isOpen ? '▾' : '▸'}
              </span>
            </span>
          </button>
        </h3>
      ) : (
        <div className={joinClassNames('qzs-section-header', classNames?.header)}>
          <div className="qzs-section-heading">
            {icon ? <span aria-hidden="true">{renderIconSlot(icon)}</span> : null}
            <div>
              <h3 className={joinClassNames('qzs-section-title', classNames?.title)}>{title}</h3>
              {description ? (
                <p className={joinClassNames('qzs-section-desc', classNames?.description)}>
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          {badge}
        </div>
      )}
      {showBody ? (
        <div id={contentId} className={joinClassNames('qzs-section-body', classNames?.body)}>
          {children}
        </div>
      ) : null}
    </section>
  );
}
