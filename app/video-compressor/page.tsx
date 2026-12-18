import CompressorPage from "@/components/compressors/CompressorPage";
import VideoCompressor from "@/components/compressors/VideoCompressor";
import { metaFor } from "@/lib/compressors/content";
export const revalidate = 60;
export const metadata = metaFor("video-compressor");
export default function Page() { return <CompressorPage slug="video-compressor"><VideoCompressor /></CompressorPage>; }
