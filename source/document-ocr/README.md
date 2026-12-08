# Document OCR with ResNet-18

A Python notebook that combines an EMNIST letter classifier with OpenCV document segmentation. It denoises and binarizes page images, groups contours into lines, infers spaces from gaps between characters, and classifies character crops with ResNet-18.

## Run locally

1. Install the dependencies with `python -m pip install -r requirements.txt`.
2. Run `jupyter lab` and open `document_ocr.ipynb`.
3. Run the EMNIST benchmark and training sections. They download [EMNIST Letters](https://www.nist.gov/itl/products-and-services/emnist-dataset) and [the pretrained weights used in the original experiment](https://huggingface.co/sanjeevan7/emnist-letters-eng-resnet18-v2). A GPU is recommended for the six training configurations.
4. Save an image with light English text on a dark background in `documents/` and run the inference cells. If you add `reference.txt`, the last section compares the transcription with the output.

## Experimental scope

The original run logged 94.98% accuracy for the pretrained classifier on the EMNIST test set and 97.23% for one fine-tuned configuration on deliberately noised validation folds. The full-document experiment recorded a character error rate of 59.23%. Touching characters, punctuation, and complex layouts are limitations.

This edition uses the final supplied notebook, including its 3 × 3 morphological closing, revised line-grouping tolerance, and first-page inference preview. It takes local input paths and omits outputs, course content, embedded assets, private dataset links, and a duplicated evaluation cell. Model weights and document images are obtained separately. This export was checked for notebook structure and Python syntax. Training and document inference were not rerun.

