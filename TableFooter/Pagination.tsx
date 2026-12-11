export const Pagination = ({ pageIndex, totalPages, unloadedPages, goToPage }:{
  pageIndex: number,
  totalPages: number,
  total: number,
  unloadedPages: number
  goToPage: (param: number) => void
}) => {
  const totalServerPages = totalPages + (
    unloadedPages > 0 ? unloadedPages : 0
  )
  return (
    <>
      {Array.from({ length: totalServerPages }).map((_,i) => {
        let hidden = false;
        if(totalServerPages > 4){
          hidden = (
            i <= (pageIndex - 2) && i < (totalServerPages - 3)
          ) || (
            (pageIndex === 0 && i > (4 + pageIndex - 2)) ||
            (pageIndex > 0 && i > (3 + pageIndex - 2))
          );
        }

        return (
          <button
            key={`page-${i}`}
            type="button"
            aria-current={pageIndex === i ? "page" : undefined}
            className={`
              relative inline-flex items-center border px-4 py-2 text-sm font-medium focus:z-20
              ${hidden ? 'hidden':'inline-flex'}
              ${
                pageIndex === i ? 
                'z-10 border-white/50 bg-gray-100/70 text-gray-800':
                'border-white/30 hover:bg-white/10 text-gray-100'
              } 
            `}
            onClick={() => goToPage(
              i >= totalPages ? totalPages : i
            )}
          >{i+1}</button>
        )
      })}
    </>
  );
};