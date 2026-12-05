import React, { useCallback, useEffect, useState } from 'react';

export const SANDBOX_TOUR_STORAGE_KEY = 'robosa_sandbox_tour_seen_v1' as const;

export interface TourStepDefinition {
  targetId: string;
  title: string;
  description: string;
  preferredPlacement: 'bottom' | 'left' | 'right';
  requiresRightDockOpen?: boolean;
}

export const SANDBOX_TOUR_STEPS: readonly TourStepDefinition[] = [
  {
    targetId: 'tour-project-name',
    title: 'Give Your Invention a Name',
    description:
      'Click inside this box anytime to type a creative title for the circuit project you are building today.',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-undo',
    title: 'Step Back Anytime With Undo',
    description:
      'Moved a part or removed a wire by accident? Click this curved arrow or press Ctrl+Z to undo your last step right away.',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-save-open',
    title: 'Save or Open Your Projects',
    description:
      'Click Save to download your circuit and code to your computer, or click Open to load a project file you built earlier.',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-workbench-uno',
    title: 'Build on Your Arduino Workbench',
    description:
      'Your Arduino Uno lives right here on the mat. Drag parts wherever you like and click any glowing pin to connect a colorful wire.',
    preferredPlacement: 'right',
  },
  {
    targetId: 'tour-parts-dock',
    title: 'Pick Parts From the Drawer',
    description:
      'Explore LEDs, buttons, dials, buzzers, and sensors in this drawer, then click any part card to drop it onto your board.',
    preferredPlacement: 'left',
    requiresRightDockOpen: true,
  },
  {
    targetId: 'tour-presets-tab',
    title: 'Explore Ready-Made Starter Circuits',
    description:
      'Open the Starter Circuits tab whenever you want to load a working example build and see how the wires and code work together.',
    preferredPlacement: 'left',
    requiresRightDockOpen: true,
  },
  {
    targetId: 'tour-dock-toggle',
    title: 'Slide the Drawer Closed for Extra Space',
    description:
      'Click this side handle whenever you want to tuck the parts drawer away and enjoy a wider workbench view.',
    preferredPlacement: 'left',
  },
  {
    targetId: 'tour-circuit-check',
    title: 'Check Your Wires Before Powering Up',
    description:
      'Click this button anytime to make sure every part on your board has the power and ground wires it needs.',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-code',
    title: 'Write Code and Watch Live Messages',
    description:
      'Click Code to open your Arduino sketch editor and read live sensor messages inside the Serial Monitor.',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-run',
    title: 'Power Up Your Invention',
    description:
      'When your wires are ready, press Run Circuit to upload your code, light up your LEDs, and test your sensors live!',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-help',
    title: 'Replay This Walkthrough Anytime',
    description:
      'Whenever you want a quick reminder about what any button on the page does, click this question mark button in the corner.',
    preferredPlacement: 'bottom',
  },
  {
    targetId: 'tour-theme',
    title: 'Switch Between Night and Day Themes',
    description:
      'Click this button to change the whole workbench from the dark night look to a bright daylight look whenever your eyes need a change.',
    preferredPlacement: 'bottom',
  },
];

export function hasSeenSandboxTour(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(SANDBOX_TOUR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSandboxTourSeen(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SANDBOX_TOUR_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export interface OnboardingTourProps {
  isOpen: boolean;
  rightDockOpen: boolean;
  onEnsureRightDockOpen: () => void;
  onClose: () => void;
}

interface SpotlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CardPosition {
  left: number;
  top: number;
  arrowDirection: 'up' | 'left' | 'right';
}

const CARD_W = 356;
const CARD_EST_H = 228;
const VIEWPORT_MARGIN = 16;

function computeCardPosition(
  box: SpotlightBox,
  placement: TourStepDefinition['preferredPlacement']
): CardPosition {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 760;

  let left = box.left;
  let top = box.top + box.height + 18;
  let arrowDirection: CardPosition['arrowDirection'] = 'up';

  if (placement === 'left') {
    left = box.left - CARD_W - 20;
    top = Math.max(70, box.top + Math.min(40, box.height / 4));
    arrowDirection = 'right';
  } else if (placement === 'right') {
    left = box.left + box.width + 20;
    top = Math.max(70, box.top + 12);
    arrowDirection = 'left';
  } else {
    left = box.left + box.width / 2 - CARD_W / 2;
    top = box.top + box.height + 18;
    arrowDirection = 'up';
  }

  const clampedLeft = Math.min(
    vw - CARD_W - VIEWPORT_MARGIN,
    Math.max(VIEWPORT_MARGIN, Math.round(left))
  );
  const clampedTop = Math.min(
    vh - CARD_EST_H - VIEWPORT_MARGIN,
    Math.max(64, Math.round(top))
  );

  return {
    left: clampedLeft,
    top: clampedTop,
    arrowDirection,
  };
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  isOpen,
  rightDockOpen,
  onEnsureRightDockOpen,
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [spotlight, setSpotlight] = useState<SpotlightBox | null>(null);

  const step = SANDBOX_TOUR_STEPS[stepIndex] ?? SANDBOX_TOUR_STEPS[0];
  const totalSteps = SANDBOX_TOUR_STEPS.length;
  const progressPercent = Math.round(((stepIndex + 1) / totalSteps) * 100);

  // Reset to step 0 each time the tour opens
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Open right dock automatically if the active step spotlights inside it
  useEffect(() => {
    if (!isOpen) return;
    if (step.requiresRightDockOpen && !rightDockOpen) {
      onEnsureRightDockOpen();
    }
  }, [isOpen, step, rightDockOpen, onEnsureRightDockOpen]);

  const measureTarget = useCallback(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const el = document.querySelector(`[data-tour-id="${step.targetId}"]`);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 6;
    setSpotlight({
      left: Math.round(rect.left - pad),
      top: Math.round(rect.top - pad),
      width: Math.round(Math.max(32, rect.width + pad * 2)),
      height: Math.round(Math.max(32, rect.height + pad * 2)),
    });
  }, [isOpen, step.targetId]);

  useEffect(() => {
    if (!isOpen) return;
    measureTarget();
    // Re-measure after drawer slide transition completes
    const timer = window.setTimeout(measureTarget, 360);
    window.addEventListener('resize', measureTarget);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
    };
  }, [isOpen, stepIndex, rightDockOpen, measureTarget]);

  const handleFinish = useCallback(() => {
    markSandboxTourSeen();
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleFinish();
      } else if (e.key === 'ArrowRight') {
        if (stepIndex < totalSteps - 1) {
          setStepIndex((i) => i + 1);
        } else {
          handleFinish();
        }
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, stepIndex, totalSteps, handleFinish]);

  if (!isOpen || !spotlight) return null;

  const cardPos = computeCardPosition(spotlight, step.preferredPlacement);
  const isLastStep = stepIndex === totalSteps - 1;

  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome to the Robosa circuit workbench">
      {/* Clickable Backdrop Layer */}
      <div
        onClick={handleFinish}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 205,
          background: 'transparent',
        }}
      />

      {/* Fluid Morphing Volt-Lime Spotlight Frame */}
      <div
        className="rb-tour-spotlight-ring"
        style={{
          left: `${spotlight.left}px`,
          top: `${spotlight.top}px`,
          width: `${spotlight.width}px`,
          height: `${spotlight.height}px`,
        }}
      />

      {/* Floating Student Guide Card */}
      <div
        className="rb-tour-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          left: `${cardPos.left}px`,
          top: `${cardPos.top}px`,
        }}
      >
        {/* Header Row with Animated Robosa Pointer Icon & Step Counter */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <div
              className="rb-tour-arrow-bob"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                backgroundColor: 'var(--rb-bg-olive)',
                border: '1px solid var(--rb-border-olive)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--rb-volt)',
                flexShrink: 0,
              }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                style={{
                  transform:
                    cardPos.arrowDirection === 'right'
                      ? 'rotate(90deg)'
                      : cardPos.arrowDirection === 'left'
                      ? 'rotate(-90deg)'
                      : 'rotate(0deg)',
                }}
              >
                <path
                  d="M12 19V5M12 5L6 11M12 5L18 11"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h3
              style={{
                margin: 0,
                fontSize: '15px',
                fontWeight: 800,
                color: 'var(--rb-text-main)',
                lineHeight: 1.25,
              }}
            >
              {step.title}
            </h3>
          </div>

          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--rb-volt)',
              flexShrink: 0,
            }}
          >
            {stepIndex + 1} / {totalSteps}
          </span>
        </div>

        {/* Friendly Full-Sentence Explanation */}
        <p
          style={{
            margin: 0,
            fontSize: '13px',
            color: 'var(--rb-text-secondary)',
            lineHeight: 1.55,
          }}
        >
          {step.description}
        </p>

        {/* Robosa Volt-Lime Progress Bar (Matches Profile & Mission Cards) */}
        <div
          style={{
            width: '100%',
            height: '6px',
            borderRadius: '3px',
            backgroundColor: '#19231A',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${progressPercent}%`,
              height: '100%',
              backgroundColor: 'var(--rb-volt)',
              transition: 'width 0.36s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </div>

        {/* Navigation Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            paddingTop: '2px',
          }}
        >
          <button
            type="button"
            onClick={handleFinish}
            style={{
              background: 'none',
              border: 'none',
              padding: '4px 2px',
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--rb-text-muted)',
            }}
          >
            Skip walkthrough
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {stepIndex > 0 && (
              <button
                type="button"
                className="rb-toolbar-btn"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                style={{ height: '32px', padding: '0 12px' }}
              >
                Previous
              </button>
            )}

            <button
              type="button"
              className="rb-cta-run"
              onClick={() => {
                if (isLastStep) {
                  handleFinish();
                } else {
                  setStepIndex((i) => i + 1);
                }
              }}
              style={{ height: '32px', padding: '0 14px', fontSize: '11.5px' }}
            >
              <span>{isLastStep ? 'Start Building' : 'Next Tip'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
