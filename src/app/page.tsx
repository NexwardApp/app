import index from "../../public/data/index.json";
import { Landing } from "@/components/Landing";

export default function Page() {
  const i = index as { total: number; generated: string };
  return <Landing total={i.total} generated={i.generated.slice(0, 10)} />;
}
