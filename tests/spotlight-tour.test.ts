// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { createSpotlightTour } from '../src/ui/components/spotlight-tour';

describe('Interactive UI Spotlight Tour', () => {
  it('should render spotlight overlay with 5 steps without preset jumpstart', () => {
    let closed = false;
    const tour = createSpotlightTour(() => { closed = true; });
    document.body.appendChild(tour);

    expect(tour.classList.contains('spotlight-tour-overlay')).toBe(true);
    expect(tour.querySelectorAll('.tour-step-dot').length).toBe(5);
    expect(tour.querySelector('#btn-spotlight-preset')).toBeNull();

    const nextBtn = tour.querySelector('#btn-spotlight-next') as HTMLButtonElement;
    nextBtn.click();
    expect(tour.innerHTML).toContain('Not every URI needs to conform');
    expect(tour.innerHTML).toContain('RT-P01');

    const closeBtn = tour.querySelector('#btn-spotlight-close') as HTMLButtonElement;
    closeBtn.click();
    expect(closed).toBe(true);
    tour.remove();
  });

  it('detaches window keydown listener when removed from DOM without clicking close', () => {
    let closeCalls = 0;
    const tour = createSpotlightTour(() => { closeCalls++; });
    document.body.appendChild(tour);
    tour.remove();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closeCalls).toBe(0);
    expect(tour.innerHTML).toContain('STEP 1 OF 5');
  });
});
