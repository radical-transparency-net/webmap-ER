// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { createTutorialModal } from '../src/ui/components/tutorial-modal';

describe('Interactive 5-Step Guided Tour Modal', () => {
  it('should render 5 step dots without sample preset launch button', () => {
    let closed = false;
    const modal = createTutorialModal(() => { closed = true; });

    expect(modal.querySelectorAll('.tour-step-dot').length).toBe(5);
    expect(modal.querySelector('#btn-launch-preset')).toBeNull();
    (modal.querySelector('#tutorial-close-btn') as HTMLButtonElement).click();
    expect(closed).toBe(true);
  });
});
