import * as React from "react";

/**
 * Resets pagination when any filter dependency changes.
 *
 * Uses the "adjust state during render" pattern recommended by React instead of
 * calling setState inside an effect:
 * https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
 */
export function useResetPageOnChange(
  deps: ReadonlyArray<unknown>,
  setPage: (page: number) => void
): void {
  const [prevDeps, setPrevDeps] = React.useState(deps);
  const changed =
    deps.length !== prevDeps.length ||
    deps.some((dep, index) => !Object.is(dep, prevDeps[index]));

  if (changed) {
    setPrevDeps(deps);
    setPage(1);
  }
}
