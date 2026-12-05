import { StoreProvider } from "@/lib/store";
import { PublicBooking } from "@/components/public/public-booking";

export default function Home() {
  return (
    <StoreProvider scope="public">
      <PublicBooking />
    </StoreProvider>
  );
}
