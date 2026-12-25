"use client";
export default function ErrorPage({ reset }: { reset: () => void }) { return <div className="wrap grid min-h-[70vh] place-content-center py-24 text-center"><h1 className="t2">Un incident est survenu</h1><p className="mt-4 text-pierre">Votre panier est conservé. Réessayez dans un instant.</p><button className="btn btn-noir mx-auto mt-10" onClick={reset}>Réessayer</button></div>; }
