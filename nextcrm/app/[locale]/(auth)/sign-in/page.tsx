import { getTranslations } from "next-intl/server";
import Image from "next/image";

import { LoginComponent } from "./components/LoginComponent";

const SignInPage = async () => {
  const t = await getTranslations("AuthPages");

  return (
    <div className="h-full px-4">
      <div className="py-10">
        <Image src="/images/de-jong-interieur-mark.svg" alt="De Jong Interieur" width={72} height={72} priority className="mb-6 h-16 w-16" />
        <p className="mb-3 text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">De Jong Interieur</p>
        <h1 className="scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl">
          {t("welcome", { appName: process.env.NEXT_PUBLIC_APP_NAME ?? "" })}
        </h1>
      </div>
      <div>
        <LoginComponent />
      </div>
    </div>
  );
};

export default SignInPage;
