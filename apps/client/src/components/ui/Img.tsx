import { useState, type ImgHTMLAttributes } from "react";
import { cn } from "../../lib/cn";
import { Placeholder } from "./Placeholder";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string;
  /** Colour of the block shown when there is no image or it fails to load. */
  tone?: string;
  wrapperClassName?: string;
};

/** <img> that degrades to a tonal block instead of a broken-image icon. */
export function Img({ src, tone = "#d9cfc0", alt = "", className, wrapperClassName, ...rest }: Props) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <Placeholder tone={tone} className={cn("size-full", wrapperClassName)} />;
  return <img src={src} alt={alt} decoding="async" onError={() => setFailed(true)} className={cn("size-full object-cover", className)} {...rest} />;
}
