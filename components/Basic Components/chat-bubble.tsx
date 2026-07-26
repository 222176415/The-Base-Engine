import React from 'react'
import { Message } from 'ai-stream-experimental'
import ReactMarkdown from 'react-markdown'
import Balancer from 'react-wrap-balancer'
import { Card, CardHeader, CardTitle ,CardContent ,CardFooter ,CardDescription} from '@/components/ui/card'


const wrappedText = (text :string) =>{
    return (
        <Balancer className="text-sm font-medium">
            {text}
        </Balancer>
    )
}
// interface chatBubbleProps extends Partial <Message> {
//     sources:string[];
// }    
const chatBubble = ({ role, content , sources  }: Message) => {
const wrappedMessage = wrappedText(content) ;
  return (
<>
<Card className="my-2">
<CardHeader>
    <CardTitle className={role != "assistant" ? "text-amber-500 dark:text-amber-200" : "text-blue-500 dark:text-blue-200"}>
{role == "assistant" ? "AI " :"You"}
    </CardTitle>
</CardHeader>
<CardContent className="text-sm">
    <div className="prose prose-invert" >
        <Balancer>
            {wrappedMessage}
        </Balancer>
    </div>
</CardContent>
<CardFooter>
    <CardDescription className="w-full">
{sources?.map (src => {
    return (        
        <Card>
            <CardHeader>
                <CardTitle>
                    {src.title}
                </CardTitle>
            </CardHeader>
        </Card>
    )
})}
    </CardDescription>
</CardFooter>
</Card>
</>
  )
}



export default chatBubble
