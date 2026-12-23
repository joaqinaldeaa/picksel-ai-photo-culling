# Picksel — AI Ethics, Fairness & Robustness Report

*Based on held-out real test set (`n=366`) using model `ensemble_v1`. Re-run via `python -m ml.ethics_eval` after training to regenerate.*

## 1. Subgroup Performance Breakdown

| Dimension | Subgroup | N | Overall Accuracy | Macro F1 | Exact Match |
|---|---|---:|---:|---:|---:|
| `lighting` | bright (labeled) | 59 | 95.25% | 69.05% | 76.27% |
| `lighting` | dark (labeled) | 69 | 91.01% | 71.14% | 55.07% |
| `lighting` | normal (labeled) | 166 | 96.75% | 89.33% | 85.54% |
| `face_presence` | no_face (labeled) | 219 | 95.16% | 90.08% | 77.17% |
| `face_presence` | with_face (labeled) | 75 | 94.93% | 91.35% | 74.67% |

## 2. Measured Accuracy Gaps

- **Lighting subgroup gap (max − min accuracy):** `5.74%`
- **Face-presence subgroup gap (max − min accuracy):** `0.23%`

## 3. Documented Limitations & Ethical Safeguards

1. **Artistic Intent & Subjectivity**: Technical detectors cannot distinguish deliberate artistic choices (such as low-key dark portraits, high-key studio lighting, shallow depth-of-field bokeh, or intentional off-center negative-space framing) from technical errors.
2. **Lighting & Skin-Tone Bias**: Face detectors and luminance thresholds can behave unevenly under backlit, dim, or high-contrast scenes. Photographers should label diverse lighting and skin-tone conditions in `labels.csv` and inspect subgroup deltas before deployment.
3. **Human-in-the-Loop Override**: Every AI prediction is advisory only. Users can override any photo's decision (`Keep` / `Reject` / `Pindah Grup`), ignore flags, disable `Tidak Center` via `Bebas` composition mode, and tune sensitivity sliders.
4. **Non-Destructive & 100% Local Privacy**: Original client photographs are never deleted, modified, or sent to any external API or cloud service.
