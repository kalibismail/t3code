import { SOURCE_CONTROL_MEDIA_ASSET } from "@t3tools/contracts";
import { sourceControlClients } from "@t3tools/client-runtime/source-control-clients";
import { mediaKindFromPath } from "@t3tools/shared/mediaPreview";
import { mediaUrlReference } from "@t3tools/client-runtime/media-reference";
import type { ExpandedImageItem, ExpandedImagePreview } from "./ExpandedImagePreview";
import { resolveExternalWebLinkHost } from "./externalLinkContextMenu";
import { resolveProtocolRelativeMediaUrl } from "../media/mediaContent";

export const markdownImageItems = new WeakMap<Element, ExpandedImageItem>();

/** A private repository's file loads only through the asset its thumbnail already uses. */
function linksToOwnHostMedia(href: string, item: ExpandedImageItem): boolean {
  const resource = item.actionsSource?.asset?.resource;
  return (
    resource?._tag === SOURCE_CONTROL_MEDIA_ASSET &&
    sourceControlClients.mediaUrl(resolveProtocolRelativeMediaUrl(href))?.fetchUrl === resource.url
  );
}

/** The linked file stands in for its thumbnail, unless it is the same host file. */
function galleryItem(image: Element, registered: ExpandedImageItem): ExpandedImageItem | null {
  const link = image.closest("a");
  if (!link) return registered;
  const href = link.getAttribute("href") ?? "";
  if (mediaKindFromPath(href) !== "image") return null;
  if (resolveExternalWebLinkHost(href) === null || linksToOwnHostMedia(href, registered)) {
    return registered;
  }
  const src = resolveProtocolRelativeMediaUrl(href);
  const reference = mediaUrlReference(href);
  return {
    ...registered,
    src,
    originalUrl: href,
    actionsSource: {
      kind: "image",
      name: registered.name,
      src,
      ...(reference ? { reference } : {}),
    },
  };
}

export function markdownImageGallery(
  element: Element,
  selected: ExpandedImageItem,
): ExpandedImagePreview {
  const scope = element.closest("[data-image-gallery]") ?? element.closest(".chat-markdown");
  const clickedHref = element.closest("a")?.getAttribute("href");
  const clicked = markdownImageItems.get(element);
  const selectedItem =
    clicked && clickedHref && linksToOwnHostMedia(clickedHref, clicked) ? clicked : selected;
  const images: ExpandedImageItem[] = [];
  let index = -1;
  for (const image of scope?.querySelectorAll("img") ?? []) {
    const registered = markdownImageItems.get(image);
    const item = registered && galleryItem(image, registered);
    if (!item) continue;
    if (image === element || (!clicked && index < 0 && item.src === selectedItem.src)) {
      index = images.length;
      images.push(selectedItem);
    } else {
      images.push(item);
    }
  }
  return index < 0 ? { images: [selectedItem], index: 0 } : { images, index };
}

/**
 * Widens the single-image preview of an image in an expanded tool row to the images its group
 * viewed. Built from the group's entries: its thumbnail strip can be virtualized out of the DOM.
 */
export function workGroupImageGallery(
  viewedImages: ReadonlyArray<{ readonly path: string; readonly item: ExpandedImageItem | null }>,
  clickedPath: string | null,
  preview: ExpandedImagePreview,
): ExpandedImagePreview {
  const selected = preview.images[preview.index];
  if (preview.images.length !== 1 || !selected) return preview;
  const images: ExpandedImageItem[] = [];
  let index = -1;
  for (const viewed of viewedImages) {
    if (viewed.path === clickedPath) {
      index = images.length;
      images.push(selected);
    } else if (viewed.item) {
      images.push(viewed.item);
    }
  }
  return index < 0 ? preview : { images, index };
}
