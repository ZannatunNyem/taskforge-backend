import { DemoReadOnlyGuard } from './demo-read-only.guard';

describe('DemoReadOnlyGuard', () => {
  it('should be defined', () => {
    expect(new DemoReadOnlyGuard()).toBeDefined();
  });
});
