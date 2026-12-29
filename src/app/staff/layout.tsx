import { StaffNav } from "@/components/StaffNav";

// Navigation only. Each staff page checks the role itself, because a layout does not run again
// when the user moves between its pages.
export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StaffNav />
      {children}
    </>
  );
}
