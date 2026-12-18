import CompressorPage from "@/components/compressors/CompressorPage";
import FileCompressor from "@/components/compressors/FileCompressor";
import { metaFor } from "@/lib/compressors/content";
export const revalidate = 60;
export const metadata = metaFor("file-compressor");
export default function Page() { return <CompressorPage slug="file-compressor"><FileCompressor /></CompressorPage>; }
