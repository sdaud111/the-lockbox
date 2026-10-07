import Auth from "../components/Auth";

export default function Login() {
  return (
    <div className="flex flex-col gap-8 justify-center items-center h-screen">
      <Auth type="Login" />
    </div>
  )
}