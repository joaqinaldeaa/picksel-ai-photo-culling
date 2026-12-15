# Picksel — AI Ethics, Fairness & Robustness Report

*Auto-generated from held-out real test set (`n=294`) using model `hist_gradient_boosting_v1`.*

## 1. Subgroup Performance Breakdown

| Dimension | Subgroup | N | Overall Accuracy | Macro F1 | Exact Match |
|---|---|---:|---:|---:|---:|
| `lighting` | bright (labeled) | 59 | 94.24% | 66.79% | 71.19% |
| `lighting` | dark (labeled) | 69 | 90.72% | 70.49% | 53.62% |
| `lighting` | normal (labeled) | 166 | 96.75% | 89.21% | 85.54% |
| `face_presence` | no_face (labeled) | 219 | 94.98% | 89.50% | 76.26% |
| `face_presence` | with_face (labeled) | 75 | 94.40% | 90.17% | 72.00% |

## 2. Measured Accuracy Gaps

- **Lighting subgroup gap (max − min accuracy):** `6.03%`
- **Face-presence subgroup gap (max − min accuracy):** `0.58%`

## 3. Documented Limitations & Ethical Safeguards

1. **Artistic Intent & Subjectivity**: Technical detectors cannot distinguish deliberate artistic choices (such as low-key dark portraits, high-key studio lighting, shallow depth-of-field bokeh, or intentional off-center negative-space framing) from technical errors.
2. **Lighting & Skin-Tone Bias**: Face detectors and luminance thresholds can behave unevenly under backlit, dim, or high-contrast scenes. Photographers should label diverse lighting and skin-tone conditions in `labels.csv` and inspect subgroup deltas before deployment.
3. **Human-in-the-Loop Override**: Every AI prediction is advisory only. Users can override any photo's decision (`Keep` / `Reject` / `Pindah Grup`), ignore flags, disable `Tidak Center` via `Bebas` composition mode, and tune sensitivity sliders.
4. **Non-Destructive & 100% Local Privacy**: Original client photographs are never deleted, modified, or sent to any external API or cloud service.
