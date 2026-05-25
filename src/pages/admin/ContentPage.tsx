import { useRef } from "react";
import AdminSectionViews from "../../components/admin/AdminSectionViews";
import useAdminTotals from "../../features/admin/useAdminTotals";

export default function ContentPage() {
  const imageUploadInputRef = useRef<HTMLInputElement>(null);
  const videoUploadInputRef = useRef<HTMLInputElement>(null);

  return (
    <AdminSectionViews
      adminTotals={useAdminTotals()}
      filteredMediaItems={[]}
      imageUploadInputRef={imageUploadInputRef}
      removeMediaItem={() => {}}
      section="contenido"
      videoUploadInputRef={videoUploadInputRef}
    />
  );
}
