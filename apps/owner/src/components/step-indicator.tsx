'use client';

import { Check } from '@phosphor-icons/react'

interface StepIndicatorProps {
  steps: string[];
  currentStep: number;
  /** `vertical` — danh sách bước xếp dọc (timeline); mặc định `horizontal` */
  orientation?: 'horizontal' | 'vertical';
}

export function StepIndicator({
  steps,
  currentStep,
  orientation = 'horizontal',
}: StepIndicatorProps) {
  if (orientation === 'vertical') {
    return (
      <nav className="flex flex-col w-full" aria-label="Tiến trình các bước">
        {steps.map((label, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;
          const isLast = index === steps.length - 1;

          return (
            <div key={index} className="flex gap-3 min-h-0">
              <div className="flex flex-col items-center shrink-0 w-9">
                <div
                  className={`
                    relative flex items-center justify-center w-9 h-9 rounded-full border-2 transition-all shrink-0
                    ${
                      isCompleted
                        ? 'bg-primary border-primary'
                        : isActive
                          ? 'bg-primary border-primary ring-4 ring-primary/20'
                          : 'bg-white border-grey-100'
                    }
                  `}
                >
                  {isCompleted ? (
                    <Check weight="bold" size={16} className="text-white" />
                  ) : (
                    <span
                      className={`text-sm font-bold ${
                        isActive ? 'text-white' : 'text-grey-400'
                      }`}
                    >
                      {index + 1}
                    </span>
                  )}
                </div>
                {!isLast && (
                  <div
                    className={`w-0.5 flex-1 min-h-[12px] my-1 transition-colors ${
                      isCompleted ? 'bg-primary' : 'bg-grey-100'
                    }`}
                    aria-hidden
                  />
                )}
              </div>
              <div className={`pb-5 ${isLast ? 'pb-0' : ''} pt-1.5 min-w-0`}>
                <p
                  className={`text-sm font-medium leading-snug ${
                    isActive || isCompleted ? 'text-primary' : 'text-grey-400'
                  }`}
                >
                  {label}
                </p>
              </div>
            </div>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="flex items-start justify-between w-full">
      {steps.map((label, index) => {
        const isCompleted = index < currentStep;
        const isActive = index === currentStep;

        return (
          <div key={index} className="flex flex-col items-center flex-1">
            <div className="flex items-center w-full">
              {/* Connector line before */}
              <div
                className={`flex-1 h-0.5 transition-colors ${
                  index === 0 ? 'invisible' : isCompleted ? 'bg-primary' : 'bg-grey-100'
                }`}
              />

              {/* Circle */}
              <div
                className={`
                  relative flex items-center justify-center w-9 h-9 rounded-full border-2 transition-all shrink-0
                  ${
                    isCompleted
                      ? 'bg-primary border-primary'
                      : isActive
                        ? 'bg-primary border-primary ring-4 ring-primary/20'
                        : 'bg-white border-grey-100'
                  }
                `}
              >
                {isCompleted ? (
                  <Check weight="bold" size={16} className="text-white" />
                ) : (
                  <span
                    className={`text-sm font-bold ${
                      isActive ? 'text-white' : 'text-grey-400'
                    }`}
                  >
                    {index + 1}
                  </span>
                )}
              </div>

              {/* Connector line after */}
              <div
                className={`flex-1 h-0.5 transition-colors ${
                  index === steps.length - 1
                    ? 'invisible'
                    : isCompleted
                      ? 'bg-primary'
                      : 'bg-grey-100'
                }`}
              />
            </div>

            {/* Label */}
            <p
              className={`mt-2 text-xs font-medium text-center leading-tight ${
                isActive || isCompleted ? 'text-primary' : 'text-grey-400'
              }`}
            >
              {label}
            </p>
          </div>
        );
      })}
    </div>
  );
}
