import CompressorPage from "@/components/compressors/CompressorPage";
import ImageCompressor from "@/components/compressors/ImageCompressor";
import { metaFor } from "@/lib/compressors/content";
export const revalidate = 60;
export const metadata = metaFor("image-compressor");
export default function Page() { return <CompressorPage slug="image-compressor"><ImageCompressor /></CompressorPage>; }
