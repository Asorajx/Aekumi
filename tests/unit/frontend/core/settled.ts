// Waits until every change made so far has been handed to the (stubbed) file, so a test can look at what a later change wrote.
export const settled = () => new Promise<void>((resolve) => setTimeout(resolve))
