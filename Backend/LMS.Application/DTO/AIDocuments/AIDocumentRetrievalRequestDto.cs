using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace LMS.Application.DTO.AIDocuments
{
    public class AIDocumentRetrievalRequestDto
    {

        public string Question { get; set; } = string.Empty;

        public int Limit { get; set; } = 5;


    }
}
