const images = document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]');

if (images.length > 0) {
  const imagesByTarget = new Map<Element, HTMLImageElement>();
  const targetsByImage = new Map<HTMLImageElement, Element>();
  const visibility = new Map<HTMLImageElement, boolean>();
  const revealImage = (image: HTMLImageElement): void => {
    if (visibility.get(image) && image.naturalWidth > 0) {
      image.classList.add("is-revealed");
    }
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const image = imagesByTarget.get(entry.target);
      if (!image) continue;
      visibility.set(image, entry.isIntersecting);
      revealImage(image);
      if (entry.isIntersecting) observer.unobserve(entry.target);
    }
  }, { threshold: 0.1 });

  images.forEach((image) => {
    const target = image.parentElement?.classList.contains("app-crop")
      ? image.parentElement
      : image;
    imagesByTarget.set(target, image);
    targetsByImage.set(image, target);
    image.classList.add("image-reveal-pending");
    image.addEventListener("load", () => revealImage(image));
    image.addEventListener("error", () => {
      observer.unobserve(targetsByImage.get(image) ?? image);
      image.classList.remove("image-reveal-pending");
    });
    if (image.complete) revealImage(image);
    observer.observe(target);
  });
}
