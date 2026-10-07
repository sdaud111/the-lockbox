import { FaGoogle } from "react-icons/fa";

export default function Auth({ type }) {
  return (
    <div className="flex flex-col gap-6 shadow-sm p-12 rounded-4xl justify-center items-center bg-[#1c1c1e] text-white">
      <div className="flex flex-col gap-2 items-center">
        <h1 className="text-2xl font-bold">{type}</h1>
        <p className="text-slate-300 ">Enter your details to sign in</p>
      </div>

      <form className="flex flex-col gap-12">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col ">
            <label htmlFor="email" className="text-[1.2rem]">
              Email
            </label>
            <input
              type="email"
              className="w-80 border-slate-300 border-2 h-8 rounded-md p-2"
            />
          </div>

          <div className="flex flex-col">
            <label htmlFor="password" className="text-[1.2rem]">
              Password
            </label>
            <input
              type="password"
              className="w-80 border-slate-300 border-2 h-8 rounded-md p-2"
            />
          </div>
        </div>

        <button
          type="submit"
          className="bg-[rgb(13,93,86)] text-white rounded-md py-2 cursor-pointer hover:bg-[rgba(13,93,86,0.9)]"
        >
          {type}
        </button>
      </form>

      <button className="flex gap-2 items-center justify-center border-2 border-slate-300 py-2 rounded-md self-stretch">
        <FaGoogle className="w-8" size={18} />
        Login with Google
      </button>
    </div>
  );
}
