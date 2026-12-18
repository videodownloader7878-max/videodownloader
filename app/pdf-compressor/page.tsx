import CompressorPage from "@/components/compressors/CompressorPage";
import PdfCompressor from "@/components/compressors/PdfCompressor";
import { metaFor } from "@/lib/compressors/content";
export const revalidate = 60;
export const metadata = metaFor("pdf-compressor");
export default function Page() { return <CompressorPage slug="pdf-compressor"><PdfCompressor /></CompressorPage>; }
