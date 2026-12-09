# Large-text navigation evidence

[Checkpoint44](../../44-native-navigation-density.md) and [verification.json](verification.json) own the final delivery. The earlier checkpoint.json preserves the browser-only checkpoint and is superseded.

Final: 49 ordinary browser passes, 1 explicit expected failure and 1 unsupported Firefox touch skip. The expected failure reproduces Windows WebKit sequential link traversal against committed pre-change CSS and is not counted as an ordinary pass. Existing regressions: 102 (63 adaptive shell, 21 scroll return, 18 actual History compact/dark/paper journeys). Nine separate Chromium baseline cases passed. Types/lint/build and local graph/vault/census passed.

56 captures are retained (9 before, 47 after); 15 representative before/after images were reviewed. Actual brand fonts were loaded explicitly. The320px/200% Chromium geometry changes from 382.5625px navigation/517px main to 157px navigation/743px main. This is geometry, not latency measurement. Full enlarged labels and 44px/nine-point targets were tested.

No-container fallback checks inject the actual delivered fallback declarations in current engines; they do not prove an older packaged WebView. Utility reachability after bounded footer scrolling differs from initial occupancy. [Checkpoint45](../../45-constrained-height-headers.md) owns the observed short landscape header issue. Native/AT/IME/contrast/performance/usability/legal/release and full-screen acceptance remain separate.
