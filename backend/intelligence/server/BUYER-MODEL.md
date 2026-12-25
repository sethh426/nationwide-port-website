# Private buyer model review

In the private admin, open Buyers and paste criteria into the buyer text box. Select **Extract + Qwen review** for a second opinion or **Extract criteria** for the existing deterministic workflow.

Qwen runs in a separate CPU process on the PORT server. The first request downloads the pinned public ONNX Q8 model from Hugging Face to the service's private temporary directory. Buyer text is passed through local IPC and is never sent to Hugging Face. No Hugging Face token or paid inference API is required for this public model. Temporary model files can disappear when the service restarts or temporary storage is cleared.

The worker checks the proposed area, acreage, budget and strict ceiling against the original text using a constrained A/B response. It cannot change the source-based fields or confirm buyer demand. A disagreement or invalid response blocks confirmation. The operator must still review the original restrictions and directly confirm the criteria before saving confirmed demand.

Only one model review runs at a time, with at most four areas per request. Loading times out after ten minutes and inference after three minutes. The server requires 1.6 GiB available memory and 1.2 GiB temporary disk before loading. The worker is stopped after 90 seconds idle. If resources or network access are insufficient, use source-based extraction. Check the admin message and server capacity before retrying.
