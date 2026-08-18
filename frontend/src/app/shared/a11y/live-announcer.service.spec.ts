import { TestBed, fakeAsync, flushMicrotasks } from '@angular/core/testing';
import { LiveAnnouncerService } from './live-announcer.service';

describe('LiveAnnouncerService', () => {
  let service: LiveAnnouncerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LiveAnnouncerService);
  });

  it('starts with an empty message', () => {
    expect(service.message()).toBe('');
  });

  it('announce() sets the message asynchronously (after the current microtask)', fakeAsync(() => {
    service.announce('Showing page 2 of 5, 48 products');
    expect(service.message()).toBe('');

    flushMicrotasks();
    expect(service.message()).toBe('Showing page 2 of 5, 48 products');
  }));

  it('clears the message before re-setting it, so an identical consecutive announcement is still observable as a change', fakeAsync(() => {
    service.announce('Aisle 5 restocked');
    flushMicrotasks();
    expect(service.message()).toBe('Aisle 5 restocked');

    service.announce('Aisle 5 restocked');
    // Cleared synchronously even though the text is identical to the current value — this is
    // what makes assistive tech re-announce a repeated message instead of treating it as a no-op.
    expect(service.message()).toBe('');

    flushMicrotasks();
    expect(service.message()).toBe('Aisle 5 restocked');
  }));
});
