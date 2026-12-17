 import type { Metadata } from "next";
 import { Poppins } from "next/font/google";
 import "./globals.css";
 import "./relatus-componentes.css";
 import { ToastContainer } from 'react-toastify';
 import 'react-toastify/dist/ReactToastify.css';
 import { AuthProvider } from "./AuthContext";
import AtualizacaoAutomatica from "./components/AtualizacaoAutomatica";
import PersonalizacaoPresenca from "./components/PersonalizacaoPresenca";
import Decoracao from "./tema/Decoracao";
 
 const poppins = Poppins({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-poppins",
});
 
 export const metadata: Metadata = {
   title: "Nucleo PTU",
   description: "Gestão de Contas Médicas",
 };
 
 export default function RootLayout({
   children,
 }: Readonly<{
   children: React.ReactNode;
 }>) {
   return (
     <html lang="pt-BR" suppressHydrationWarning>
       <head>
         <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem(\"nucleoptu.tema\")===\"dark\")document.documentElement.classList.add(\"dark\")}catch(e){}" }} />
       </head>
       <body
         className={`${poppins.variable} antialiased`}
       >
         <AuthProvider>
           <ToastContainer theme="light" autoClose={3000} />
           <AtualizacaoAutomatica />
           <PersonalizacaoPresenca />
           {children}
           <Decoracao />
         </AuthProvider>
       </body>
     </html>
   );
 }
