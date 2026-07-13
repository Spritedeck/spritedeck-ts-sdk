export class TileSet {
  readonly id: string;
  readonly url: string;
  readonly originalSource: string;
  image?: HTMLImageElement;

  constructor(id: string, url: string, originalSource = url) {
    this.id = id;
    this.url = url;
    this.originalSource = originalSource;
  }

  async loadImage(): Promise<HTMLImageElement> {
    if (this.image) {
      return this.image;
    }

    const ImageConstructor = globalThis.Image;

    if (!ImageConstructor) {
      throw new Error(
        "No Image constructor found. `loadAssets` requires a browser-like runtime.",
      );
    }

    const image = new ImageConstructor();
    this.image = image;

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error(`Failed to load tile set image: ${this.url}`));
      image.src = this.url;

      if (image.complete && image.naturalWidth > 0) {
        resolve();
      }
    });

    return image;
  }
}
